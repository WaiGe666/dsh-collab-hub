# 协同枢纽：对接文档

> 适用版本：`@local/dsh-collab-hub` 0.1.0 · 本机实测上游：`@nanmicoder/dsh-agent-teams` 0.1.28、`dsh-agent-studio` 0.1.8、`@linxin666/dsh-client-ui-task-board` 0.4.12、DSH 0.2.1-rc 系列。

本文只描述**已经核验**的上游接口。所有上游调用都集中在 `lib/*-adapter.js` 中，插件不 import 上游包、不 patch 上游 row、不写上游状态目录（teams 的 `.agent-teams` 由 teams 工具自己写；枢纽只读模式一的团队快照）。

---

## 1. 依赖与能力探测

`lib/capabilities.js` 在挂载时、以及 `tools/change` / `internal/service` 之后重新探测：

| 能力 | 探测方式 | 缺失时 |
|---|---|---|
| AgentTeams 工具 | `ctx.get('tools').schemas()` 中是否同时存在 `agent_teams_create/add_member/create_task/status/update_task/delete` | 模式一/二不可用；枢纽面板与模板管理仍可用 |
| 任务看板扩展 | `ctx.get('taskBoard').registerExtension` 是否为函数 | 不注册扩展；流水线照常，卡片不同步 |
| Studio 配置 | `settings.describe({redactSecrets:true})` 中存在 `ns === 'agent-studio'` 的条目 | 模式一“读取当前配置”禁用；仍可导入导出的四池 JSON |
| 会话控制器 | `ctx.get('sessionController').create` 是否为函数 | 模式一/二不可用（无法创建队长会话） |
| 工作区注册表 | `ctx.get('workspaceRegistry').list` 是否为函数 | 启动表单没有工作区可选 |
| Web 服务/连接 | `webServer.register` + `connection.requestRejection` | 不注册 HTTP/SSE 路由；host 服务仍可被其他插件订阅 |

**签名变化**：任何一个上游工具/服务签名变化，adapter 会返回带 `code: 'unavailable' | 'upstream' | 'timeout'` 的结构化错误；实例进入 `failed` 并保留 State/快照。`tests/core.test.mjs` 锁定当前 teams 参数形状，升级上游时先跑测试。

---

## 2. 模式一：Studio 名册 → AgentTeams 模型队长

### 2.1 数据来源

- **当前配置**：`settings.describe()` → `agent-studio` 条目 → `value`（形状见下）。
- **导出 JSON**：用户在 Studio 的“导出配置”里只导出四个池：`agents / promptSets / toolSets / skillSets`；枢纽接受同一形状的 JSON 文件。

```jsonc
{
  "agents": [{
    "id": "pm", "name": "产品经理", "note": "梳理需求",
    "model": { "provider": "p", "model": "m", "reasoningEffort": "high" },
    "fallbacks": [], "maxRetries": 5,
    "background": "model-decides", "toolPresentation": "follow",
    "promptSets": ["base"], "toolSets": ["read"], "skillSets": [], "children": ["ui"]
  }],
  "promptSets": [{ "id": "base", "sections": [{ "name": "persona", "enabled": true, "text": "你是产品经理" }] }],
  "toolSets": [{ "id": "read", "tools": ["read", "grep"] }],
  "skillSets": [{ "id": "sk", "skills": ["x"] }],
  "bindings": { "presets": [{ "presetId": "standard", "agentId": "pm" }] }
}
```

### 2.2 映射规则（`lib/studio-adapter.js`）

| Studio 字段 | 映射 | 说明 |
|---|---|---|
| `agent.name` / `id` | 成员名 | 去重；`captain` 保留字加后缀 |
| `agent.note` | 成员 `role` | 同时作为“角色说明”拼入提示词 |
| `agent.promptSets[].sections[].text` | `executionPrompt` | 按集顺序、段顺序拼接；`enabled === false` 跳过；无 `text` 的平台引用段跳过并告警 |
| `agent.model.provider/model/reasoningEffort` | 成员模型路由 | 两者成对才生效；否则继承队长并告警 |
| `agent.toolSets[].tools` | 成员工具 allow-list | 由 `lib/isolation.js` 在成员 Agent 上 `tools.restrict({allow})`；自动并入四个协调工具 |
| `agent.skillSets` | 不生效 | teams 成员无法按角色裁剪 skill 目录，映射报告告警 |
| `agent.fallbacks` | 不生效 | teams 只支持插件级 fallback，映射报告告警 |
| `agent.children` | kickoff 里的“建议委派关系” | teams 默认不允许成员嵌套；仅提示 |
| `bindings.presets` | 只用于选出 `leadAgentId` | 不绑定 Studio 预设、不接管其面板 |

**映射报告**在启动前展示：成功映射的角色、每个告警、最终成员名与模型路由。

### 2.3 启动链路

1. `sessionController.create({ workspaceId | cwd, agentPreset })` → `rename` → `selectModel`（默认模型）→ `resolveAgent`。
2. `sessionController.prompt({ requestId, sessionId, mode: 'queue', content: [{type:'text',text: kickoff}] }, signal)` 发送 kickoff。
3. kickoff 要求队长：
   - `agent_teams_create({name, description, approval:'automatic'})`；
   - 逐个 `agent_teams_add_member`，`executionPrompt` 原样传入；
   - 用 `agent_teams_create_task` 拆解并指派；
   - 结束用 `agent_teams_delete` 归档；
   - 不读其他会话/实例、不增删名册。
4. 枢纽**不调用** `agent_teams_status` 轮询（它会消费队长收件箱）。监控来源：
   - 队长会话 `session/event`（`tool/call`、`tool/result`、`assistant/message`、`turn/end`）；
   - 只读解析 `<workspace>/.agent-teams/<teamId>/team.json`（含 `archive/`），得到团队 phase、成员、任务与 output；
   - 不写 `.agent-teams`。
5. 终止：`agent_teams_delete`（中断成员并归档）；可选调用 `sessionController.cancel`；实例标记 `terminated`。

### 2.4 已声明的限制

- 没有画布 DAG：Studio 不提供节点/连线；任务图由队长模型规划。
- 条件唤起：teams 成员的工具面无法按角色裁剪 skill；fallback 链不生效。
- 模式一的“队长”是一个真实模型会话，会出现在会话列表（已重命名为“协同枢纽 · …”）。

---

## 3. 模式二：配置化流水线

### 3.1 模板 Schema（`lib/template-schema.js` 归一化）

顶层：

```jsonc
{
  "schemaVersion": 1,
  "id": "mes-cotton", "name": "...", "version": 1, "description": "...",
  "goal": { "required": true, "hint": "..." },
  "defaults": { "maxNodeRuntimeMs": 3600000, "maxHitlRejects": 5, "maxRework": 3, "maxHops": 400 },
  "roles": [{ "id": "pm", "name": "PM 产品经理", "role": "产品经理", "prompt": "...",
              "provider": "", "model": "", "reasoningEffort": "",
              "activation": "always|conditional|on-demand",
              "condition": { "path": "artifacts.req.json.frontendNeeded", "op": "eq", "value": true },
              "toolPolicy": { "allow": ["read", "write"] } }],
  "startNodeId": "req",
  "nodes": [ ... ]
}
```

节点类型：

| 类型 | 必填 | 语义 |
|---|---|---|
| `agent` | `role, instruction, output, next` | 单角色任务；输出写入 `artifacts[output.key]`，然后 `next` |
| `parallel` | `branches[{role,instruction,output}], next` | 一次创建多个任务；全部完成才继续；分支角色不可重复 |
| `hitl` | `prompt, approveTo, rejectTo` | 冻结流水线；人工通过/驳回；驳回意见注入目标节点重跑 |
| `condition` | `when{path,op,value}, then, else` | 对 State 做无 eval 判断；`op ∈ eq/neq/exists/contains/gt/lt/truthy` |
| `loop` | `maxIterations(1..20), body[], repair{roles,instruction}, onPass, onExhausted` | 每轮执行 body；body 最后一个节点必须是 `review`；全员 pass → onPass；否则未达上限 → repair → 下一轮；达上限 → onExhausted |
| `review` | 仅 loop body；`reviewers[], instruction` | 每个 reviewer 一个任务；解析 `{verdict, findings}`；全员 pass 才算通过 |
| `end` | `status: completed|failed, summaryInstruction` | 汇总、快照、看板终态、事件 |

**输出契约**：`output.mode = 'text' | 'json'`；`json` 会从最后一个 ```json 围栏或首个平衡 `{...}` 中提取，并校验 `schema` 的必需键。解析失败会让节点失败（当前版本直接失败并保留原始 output；不做自动 HITL 升级）。

**校验**：id 唯一、边目标存在、start 存在、并行分支角色不重复、HITL 双出口、loop body 末节点为 review、引用角色存在、输入 artifact key 存在、模板 ≤ 256 KiB、节点 ≤ 100、角色 ≤ 20。图上的环由 `maxHops` 兜底（HITL 驳回环是合法用法）。

**内置模板**：`toy-smoke`、`mes-cotton`、`plugin-dev`。`plugin-dev` 是“设计者/开发者/使用者/测试者/验收人”五角色插件开发流水线：设计（设计者+使用者并行）→ 设计确认 HITL → 开发 → 测试 → 评审循环（四角色评审、开发者修复）→ 最终验收 HITL。模板文件在 `templates/`，首次挂载 seed 到 `$DSH_HOME/collab-hub/templates`。

**模板管理 UI**：模板列表为可搜索的行卡片，行点击编辑，`⋯` 菜单复制/导出/删除；编辑器分“基本信息/角色/节点/JSON 高级”页签，角色/节点折叠卡片，未保存返回确认。所有模板相关下拉使用自定义 `MenuSelect`/`MenuButton`（fixed 定位、点击外部/Esc 关闭），不再依赖原生 `<select>`；`parallel branches` 与 `loop body` 复杂结构仍走 JSON 高级编辑。

### 3.2 引擎语义（`lib/engine.js`）

- 一个实例 = 一个队长 Agent + 一个 teams 团队 + 一个 `$DSH_HOME/collab-hub/instances/<id>/` 目录。
- **启动**：创建队长 → `agent_teams_create`（空团队，`approval=automatic`）→ `state.json` → 为**所有角色**逐个 `agent_teams_add_member`（条件角色也预先加入，但不调度）→ 从 `startNodeId` 推进。
- **任务**：`agent_teams_create_task({subject, description, assignee})`；轮询 `agent_teams_status` 直到终态；`completed` 才读取 `output`。
- **并行**：一次创建全部分支任务，等待全部终态。
- **HITL**：`status=awaiting_human`，不创建新任务；看板标题/徽标与 payload 更新；人工通过后走 `approveTo`，驳回走 `rejectTo` 并把意见放入下一次节点 prompt；超过 `maxHitlRejects` 失败。
- **循环**：`current={nodeId:loop, phase:'body'|'repair', bodyIndex, round}`；每轮 body 顺序执行；review 汇总 verdicts/findings；pass → onPass；fail 且 `round < maxIterations` → repair 任务；达上限 → onExhausted；`iterations[loopId]` 记录轮次。
- **结束**：`status=completed|failed`，全量快照，看板终态，事件 `taskFinished`/`taskError`；团队默认保留供检查，可由用户“归档团队”。
- **终止**：取消当前等待（AbortController）→ `agent_teams_delete` → 实例 `terminated`。
- **恢复**：启动时扫描未完成实例，`sessionController.resolveAgent(captainSessionId)` 重新得到 live Agent；`running` 继续推进，`awaiting_human` 只恢复 UI；恢复失败标记 `failed` 并写明确原因。
- **队长活性**：Host 可能回收空闲 Agent；每次关键工具调用前 `getCaptain` 检查 `ctx.agents.get(id)`，失效则 `resolveAgent` 重新解析；`add_member`/`create_task` 对 “not leading any team” 做一次重解析重试。

### 3.3 State 与存储

```
$DSH_HOME/collab-hub/
  templates/<id>.json                 # 全局模板
  instances/<instanceId>/
    meta.json                         # 不可变启动信息
    state.json                        # 原子写；revision 单调递增
    journal.jsonl                     # 追加日志（10 MB 轮转）
    snapshots/<seq>-<reason>.json     # 全量快照，保留最近 keepSnapshots 个
```

**State 关键字段**：`status、current{nodeId,round,phase}、nodeDone/nodeTotal、members{name:{roleId,memberId,status}}、artifacts{key:{kind,role,nodeId,round,text,json?,taskId}}、reviews[]、iterations{}、hitl{nodeId,prompt,reviewArtifacts,rejections}、hitlCounts{}、feedback、logs[]、errors[]、snapshotSeq`。

State 放在工作区**之外**：成员 Agent 的 workspace 沙箱无法用工作区路径读到其他实例的 State；代码产物留在用户工作区，State 里记录文件路径与摘要。

---

## 4. 记忆隔离实现

| 规则 | 实现 |
|---|---|
| 子 Agent 私有记忆仅限当前实例 | 每实例新队长会话 + 新团队 + 新成员子会话；新实例不复用任何会话 |
| 禁止跨角色读记忆 | 成员 Agent 的 `agent.ctx.tools.restrict` 去掉 `session_*`/`sessions_*`/`subagent*`/`workflow` 等；`tools.guard` 再兜底 |
| 新实例自动重置 | 实例创建只从模板复制角色定义，不复制 State/会话/团队 |
| 禁止子 Agent 私聊 | guard：原生 `send_message` 一律拒绝；`agent_teams_send_message` 仅允许 `to === 'captain'` |
| 产出统一写 State | 成员只把结果写进任务报告；引擎解析后写入 State；成员不直接写 State |
| 仅枢纽可调度 | guard 拒绝 `agent_teams_create/approve/edit_plan/add_member/remove_member/create_task/reassign_task/amend_task/resume/delete` 以及 `task_board_*`/`squads_*`/`studio_*`/`collab_hub_*` |
| 工具面收窄 | Studio toolSets / 模板 `toolPolicy.allow` → 成员 `tools.restrict({allow: [...]})`，并强制并入四个协调工具 |

**边界（重要）**：这是**模型可见工具面**的强制，不是操作系统沙箱。拥有 shell/文件权限的成员理论上仍可读取工作区内的 `.agent-teams` 引擎文件；v1 不做每角色文件系统隔离（会破坏 FE/BE 共享代码库）。State 放在 `$DSH_HOME` 已消除“通过工作区读到其他实例 State”的路径。

---

## 5. 任务看板扩展

枢纽注册 `{ id:'collab-hub', apiVersion:1 }` 扩展（`lib/board-adapter.js`）：

- 能力面：`host.tasks.create/patchContent/setStatus/linked/get`、`host.integration.read/write`、`host.events.onStatusChanged/onExecutionSettled/onTaskDeleted`、`host.publish`、`host.registerTool`。
- 卡片：一实例一卡；`create` 后 `setStatus('running')`；完成 `done`；失败/终止 `failed`。
- payload（`integrations['collab-hub']`，≤ 8 KiB）：

```jsonc
{
  "instanceId": "...", "mode": "template|studio",
  "templateId": "...", "templateName": "...",
  "phase": "running|awaiting_human|completed|failed|terminated",
  "nodeId": "loop", "round": 2,
  "progress": { "done": 4, "total": 6 },
  "hitl": { "nodeId": "review", "prompt": "...", "rejections": 0 },
  "lastError": "可选", "updatedAt": 0
}
```

- 标题：`[协同枢纽] <模板> · <短 id>`；HITL `[人工待审核]…`；完成 `[已完成]…`；失败 `[已失败]…`；终止 `[已终止]…`。卡片从不执行，内容不冻结；`patchContent` 失败只记 debug。
- 人工动作：看板卡片详情区通过 `dispatch({extensionId:'collab-hub', action:'approve-hitl'|'reject-hitl', taskId, payload:{instanceId,comment}})` 进入扩展 `handleAction`，与枢纽页面共用 `resolveHitl`；**没有 agent tool 能触发 HITL**。
- 卡片被人工删除：`onTaskDeleted` 只清映射，不终止实例。
- 看板未就绪：不注册、不报错；`BoardAdapter` 每 10s 重试，并在 `internal/service` 事件时重试。

---

## 6. 事件总线

`ctx.provide('collabHub', service)`，其他插件：

```js
const hub = ctx.get('collabHub')
const off = hub.subscribe((event) => { ... })
hub.snapshot() // 能力、工作区、模板、实例、待审核计数
```

事件信封：

```ts
{ seq, type, instanceId, ts, payload }
```

**契约事件**（`lib/events.js` 的 `CONTRACT_EVENTS`）：

| 事件 | payload |
|---|---|
| `teamCreated` | `{ teamId, name, mode, captainSessionId }` |
| `taskUpdate` | `{ nodeId?, role?, taskId?, status?, round?, log? }` |
| `memberLog` | `{ member, sessionId, kind:'assistant'|'tool'|'error', text }` |
| `taskFinished` | `{ outcome:'completed'|'failed'|'terminated', summary? }` |
| `taskError` | `{ code, message, nodeId? }` |

附加事件（additive）：`instanceStarted、nodeEntered、nodeCompleted、hitlWaiting、hitlResolved、snapshotSaved、instanceEnded`。

**SSE**：`GET /plugins/dsh-collab-hub/events`（`text/event-stream`，15s 心跳，断开清理，回放最近 30 条，慢消费者丢弃最旧）。客户端 EventSource 失败时回退 8s 轮询 `/state`。

---

## 7. HTTP 路由

全部经 `connection.requestRejection` 同源/凭据围栏，body ≤ 1 MiB，`cache-control: no-store`。

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/plugins/dsh-collab-hub/state` | 能力、工作区、模板摘要、实例摘要、最近事件 |
| GET | `/plugins/dsh-collab-hub/diagnostics` | 只读能力探测 |
| GET | `/plugins/dsh-collab-hub/instance?id=` | 实例 State + 快照列表 + journal tail + 事件 |
| GET | `/plugins/dsh-collab-hub/template?id=` | 模板完整 JSON（导出） |
| GET | `/plugins/dsh-collab-hub/snapshot?id=&name=` | 单个快照 |
| GET | `/plugins/dsh-collab-hub/events` | SSE |
| POST | `/plugins/dsh-collab-hub/template` | `{action:'save'|'import'|'delete'|'duplicate'}` |
| POST | `/plugins/dsh-collab-hub/instance` | `{mode:'template'|'studio', templateId?, goal, workspaceId?, sessionId?, ...}` 启动 |
| POST | `/plugins/dsh-collab-hub/action` | `approve-hitl/reject-hitl/terminate/archive-team` |
| POST | `/plugins/dsh-collab-hub/studio/preview` | `{document?}` → 名册映射报告 |

### 7.1 会话内组别启动与工作区解析

- Client 注册：`conversation.input.right`，`id = collab-hub-launch`，`order = 10`，`locale = collabHub`。它在 composer 工具栏内（权限选择右侧），不替换 composer、不再占用输入框下方的 dock。
- 控件是一个**无边框**紧凑下拉：默认“无”（=不启用）；**选择只切换模板，不直接启动**，没有独立的“启动”按钮，也没有“启动中/已启动”状态；模板项始终可选，**不要求 composer 有内容**。**不另设目标输入框**。
- 启动请求在用户**发送消息**时触发：`POST /instance` body `{ mode:'template', templateId, goal, sessionId }`（不带 `workspaceId`）；`goal` 为刚发送的消息文本去首尾空白，模板选择保持（sticky）。
- Host 解析顺序（`lib/capabilities.js` 的 `resolveWorkspaceForRequest`）：
  1. 显式 `workspaceId` → `resolveWorkspace(ctx, workspaceId)`（主页面行为不变）；
  2. 否则 `sessionController.inspect(sessionId)`（不激活 Agent）→ `meta.cwd`；
  3. `workspaceRegistry.resolveByPath(cwd)` 命中 → `{ workspaceId: ws.id, path: ws.path, title: ws.title }`；
  4. 未命中但 cwd 存在 → `{ workspaceId: undefined, path: cwd, title: cwd }`（路径-only 工作区）；
  5. 无 cwd / inspect 失败 → `workspace-required`（400）。
- 队长会话保护：`/state` 的实例摘要含 `captainSessionId`，并返回持久化的 `captainSessionIds`；`sessionId` 命中任一集合时 host 返回 `captain-session`（409），客户端也不渲染控件。
- 客户端读取 composer 输入：`useInput` 的 state 按 `state.draft`（string 或 `{text}`）/`state.text` 防御式提取。发送检测：前一帧非 busy、当前帧 `phase ∈ {adjudicating, submitting, claimed}`、已选模板、前一帧草稿非空且不以 `/` 开头时，按前一帧草稿启动；每次发送触发一次。输入为空只影响发送，不影响切换；不修改、不清空用户输入。
- 失败不显示状态：错误写入胶囊 `title` 并 `console.warn`；成功不显示“已启动”。
- **已知边界**：公开槽位无法拦截原发送按钮，因此普通会话仍会处理这条消息，组别实例是旁路启动；要“只启动组别、不发模型”需要接管 composer 或包装 `sessionController.prompt`，不在本版范围。
- 新建会话的输入框同样有该控件；其 `sessionId` 是一个 blank session，`meta.cwd` 来自当前选择的工作区。

工作区只接受 `workspaceRegistry` 中存在的 `workspaceId`；模板 id/实例 id 白名单正则；不接受任意文件路径。

---

## 8. 容错/降级矩阵

| 场景 | 行为 |
|---|---|
| teams 缺失 | 模式一/二入口禁用；面板显示缺失工具名；模板管理仍可用 |
| 看板缺失/关闭 | 不注册扩展；流水线照常；实例详情提示“看板未同步” |
| Studio 缺失 | 模式一“读取当前配置”禁用；可导入 JSON；模式二不受影响 |
| 会话控制器缺失 | 模式一/二不可用，明确提示 |
| 队长 Agent 被 Host 回收 | `getCaptain` 重新 `resolveAgent`；关键调用一次重试 |
| 团队被提前归档 | `add_member`/`create_task` 报 upstream 错误 → 实例 failed；`failState` 归档失败团队并保留 State |
| 任务超时 | 节点失败 → 默认实例 failed；`AbortController` 终止等待；`terminateTeam` 中断成员 |
| JSON 输出不合约 | 节点失败，错误含原始 output；实例 failed（v1 不自动升级 HITL） |
| 看板卡片被删 | 清映射，实例继续 |
| 插件 HMR/重启 | 定时器清理；未完成实例恢复；失败写 `recovery-failed` |
| HTTP/SSE 断开 | 客户端轮询兜底；host 侧无状态 |

---

## 9. 兼容性与维护

- `package.json` 不声明上游插件为依赖；上游独立安装、独立升级。
- 所有上游交互集中在 adapter；上游升级时先跑 `node tests/core.test.mjs`（契约断言），再跑一次玩具实例。
- 当前锁定的参数形状：
  - `agent_teams_create` 的 `plan.members` **不含** `executionPrompt` → 枢纽先建空团队，再用 `add_member` 传 `executionPrompt`。
  - `add_member` 参数 `name/role/provider/model/reasoning_effort/executionPrompt/tool_policy`；`member_id` 可能为空（懒启动）。
  - `create_task` 参数 `subject/description/assignee/dependencies`；`status.tasks[].output` 是任务结果。
  - `delete` 中断成员并归档；`status` 会消费队长收件箱，所以模式一禁用。
- 如果上游把 `add_member` 的 `executionPrompt` 改名或 `status` 输出字段改名，`tests/core.test.mjs` 的 fake 不会捕获（fake 只锁枢纽自己的参数），需要在 adapter 的 `teams-adapter.js` 中同步；文档更新记录在 `docs/usage.md` 的“升级检查”一节。

# 协同枢纽桥接插件（dsh-collab-hub）

DeepSeek Harness 的枢纽桥接插件：把 **Studio 名册** 与 **AgentTeams** 接起来，提供配置化业务流水线、人工审核（HITL）、带上限的循环评审、实例级记忆隔离，并把状态自动同步到 **dsh-web 任务看板**。

> 版本 **0.3.0** · 仓库：[WaiGe666/dsh-collab-hub](https://github.com/WaiGe666/dsh-collab-hub)

- 不修改任何上游插件源码；上游独立安装、独立升级。
- 不接入 dsh-web 的“Agent 中心 / 智能体小队”，不复用 Studio 面板/预设绑定；Studio 仅作为只读名册来源。
- 不涉及 Token 计费/费用统计。

## 功能

| 能力 | 说明 |
|---|---|
| 模式一：Studio 名册 → teams | 读取 Studio 四池或导出 JSON，映射为 teams 名册，由模型队长按目标编排；枢纽负责启动、监控、事件转发、看板同步、终止 |
| 模式二：配置化流水线 | 表单/JSON 模板：串行、并行、条件、HITL、带上限循环评审、结束汇总 |
| 总览/实例 | 指标卡、待人工处理、最近实例、运行环境/快捷入口；实例状态过滤+搜索+行卡片+终止 |
| 模板管理体验 | 模板行卡片 + 搜索 + 行操作菜单；编辑器按“基本信息/角色/节点/JSON”页签组织；下拉统一为可用的自定义菜单；未保存保护 |
| 内置模板 | 玩具冒烟、纯棉纺织 MES、**协同枢纽插件开发流水线**（设计者/开发者/使用者/测试者/验收人） |
| 会话内启动 | 输入框工具栏（权限选择右侧）无边框模板切换：空输入也可切换；发送消息时按输入内容启动；“无”=不启用 |
| 全局 State | 每实例独立 State，结构化产物、评审、迭代计数、日志；自动快照 |
| 记忆隔离 | 实例/角色会话隔离；成员禁止读其他会话、禁止私聊、禁止调度；仅队长（枢纽）可建任务 |
| 任务看板 | 一实例一卡；状态、进度、HITL 标记、卡片详情区审核；不重做看板 UI |
| 事件总线 | `teamCreated / taskUpdate / memberLog / taskFinished / taskError`，服务订阅 + SSE |
| 容错 | 上游缺失/关闭时插件不崩溃；对应链路降级并给出原因 |

## 安装

先安装上游（本机已安装可跳过）：

1. `@nanmicoder/dsh-agent-teams`（必需）
2. `@linxin666/dsh-web-all`（任务看板，可选）
3. `dsh-agent-studio`（模式一名册来源，可选）

安装本插件：

```text
plugin_manager install_bundle
  target: <本目录绝对路径>
```

也可以从 GitHub 获取源码再安装：

```powershell
git clone https://github.com/WaiGe666/dsh-collab-hub.git
# 然后在 plugin_manager 里 install_bundle，target 指向克隆目录
```

安装后打开 Web GUI，左侧出现“协同枢纽”。依赖芯片全绿即可使用。

## 快速开始

1. 打开“协同枢纽 → 总览”，选“玩具冒烟流水线”，填目标和工作区，启动。
2. 到达“人工待审核”时，在枢纽详情或看板卡片详情点“通过/驳回”。
3. 观察条件分支、UI 设计师（条件角色）、循环评审、结束归档。
4. 在“流水线模板”里复制/编辑 MES 示例，改成自己的业务流水线。

## 目录

```
lib/                 host 半边（ESM，无上游 import）
  index.js           装配、服务、路由、生命周期
  engine.js          模式二状态机
  mode1.js           模式一名册→模型队长
  teams-adapter.js   AgentTeams 公共面
  board-adapter.js   任务看板扩展
  studio-adapter.js  Studio 四池映射
  isolation.js       成员工具面隔离
  log-bus.js         成员日志
  storage.js         模板/实例/快照
  routes.js          HTTP + SSE
  template-schema.js 模板归一化/校验
  expr.js            无 eval 条件求值
client.js            单文件 Client 模块（主页面/侧边图标/看板槽/角标）
templates/           内置模板（toy-smoke、mes-cotton）
docs/                integration.md（对接）/ usage.md（使用）
tests/               node:test 用例（契约、引擎、隔离、看板）
scripts/             manifest 校验、模板演练
```

## 文档

- [对接文档](docs/integration.md)：上游接口/事件、Schema 映射、节点规范、记忆隔离、事件总线、容错。
- [使用文档](docs/usage.md)：依赖/安装、模式一/二教程、实例管理、常见问题、升级检查。

## 约束

- **不重开发**画布编排、多 Agent 调度引擎、看板 UI。
- **不合并**上游代码，不修改 Harness 平台底层。
- 记忆隔离在枢纽层实现（工具面 + State 存储位置），不是操作系统级沙箱；边界见对接文档第 4 节。
- HITL 仅人类可操作，不暴露 agent tool。

## License

MIT

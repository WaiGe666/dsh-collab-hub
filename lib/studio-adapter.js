/**
 * Studio roster adapter. Studio is read as a configuration source only: no
 * Studio route, panel, preset binding, or session is reused.
 *
 * The accepted shape is the live `agent-studio` settings value or its exported
 * four-pool document: { agents, promptSets, toolSets, skillSets, bindings? }.
 * @module dsh-collab-hub/studio-adapter
 */

function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}

function strings(value) {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim());
}

function truncate(text, max) {
    return text.length <= max ? text : `${text.slice(0, max)}\n…（已截断）`;
}

/**
 * Normalize a Studio document into a hub roster.
 * @param {unknown} value - Studio settings value / imported JSON.
 * @param {{ maxPromptChars?: number }} options
 * @returns {{ ok: boolean, roster?: object[], warnings: string[], error?: string, leadAgentId?: string }}
 */
export function mapStudioRoster(value, options = {}) {
    if (!isObject(value)) return { ok: false, warnings: [], error: '配置不是对象' };
    const agents = Array.isArray(value.agents) ? value.agents : undefined;
    if (agents === undefined) return { ok: false, warnings: [], error: '缺少 agents 数组（请导出 Studio 的四个配置池）' };
    if (agents.length === 0) return { ok: false, warnings: [], error: 'Studio 的 Agent 池为空' };
    const promptSets = new Map();
    for (const set of Array.isArray(value.promptSets) ? value.promptSets : []) {
        if (isObject(set) && typeof set.id === 'string' && set.id !== '') promptSets.set(set.id, set);
    }
    const toolSets = new Map();
    for (const set of Array.isArray(value.toolSets) ? value.toolSets : []) {
        if (isObject(set) && typeof set.id === 'string' && set.id !== '') toolSets.set(set.id, set);
    }
    const warnings = [];
    const usedNames = new Set();
    const roster = [];
    for (const agent of agents) {
        if (!isObject(agent)) {
            warnings.push('忽略了一个非对象 Agent 条目');
            continue;
        }
        const agentId = asString(agent.id).trim();
        if (agentId === '') {
            warnings.push('忽略了一个缺少 id 的 Agent');
            continue;
        }
        const displayName = asString(agent.name, agentId).trim() || agentId;
        let memberName = displayName.replace(/\s+/g, ' ').trim().slice(0, 64) || agentId;
        if (memberName.toLowerCase() === 'captain') memberName = `${memberName}-lead`;
        let candidate = memberName;
        let suffix = 2;
        while (usedNames.has(candidate.toLowerCase())) {
            candidate = `${memberName}-${suffix}`;
            suffix += 1;
        }
        if (candidate !== memberName) warnings.push(`成员名「${memberName}」重复，已改为「${candidate}」`);
        usedNames.add(candidate.toLowerCase());

        const promptParts = [];
        for (const setId of strings(agent.promptSets)) {
            const set = promptSets.get(setId);
            if (set === undefined) {
                warnings.push(`Agent「${displayName}」引用了不存在的提示词集「${setId}」，已跳过`);
                continue;
            }
            for (const section of Array.isArray(set.sections) ? set.sections : []) {
                if (!isObject(section) || section.enabled === false) continue;
                const text = asString(section.text);
                if (text.trim() === '') {
                    warnings.push(`Agent「${displayName}」的提示词段「${asString(section.name, '未命名')}」是平台引用段，无法读取正文，已跳过`);
                    continue;
                }
                promptParts.push(text);
            }
        }
        const note = asString(agent.note).trim();
        if (note !== '') promptParts.push(`角色说明：${note}`);
        const prompt = truncate(promptParts.join('\n\n'), options.maxPromptChars ?? 6_000);

        const tools = new Set();
        for (const setId of strings(agent.toolSets)) {
            const set = toolSets.get(setId);
            if (set === undefined) {
                warnings.push(`Agent「${displayName}」引用了不存在的工具集「${setId}」，已跳过`);
                continue;
            }
            for (const tool of strings(set.tools)) tools.add(tool);
        }
        if (strings(agent.skillSets).length > 0) {
            warnings.push(`Agent「${displayName}」配置了技能集；teams 成员无法按角色裁剪 skill 目录，该配置不生效`);
        }
        if (Array.isArray(agent.fallbacks) && agent.fallbacks.length > 0) {
            warnings.push(`Agent「${displayName}」配置了备用模型链；teams 只支持插件级 fallback，该配置不生效`);
        }
        const provider = asString(agent.model?.provider).trim();
        const model = asString(agent.model?.model).trim();
        const reasoningEffort = asString(agent.model?.reasoningEffort).trim();
        if ((provider === '') !== (model === '')) {
            warnings.push(`Agent「${displayName}」的 provider/model 未成对，模型路由已忽略`);
        }
        const children = strings(agent.children);
        if (children.length > 0) {
            warnings.push(`Agent「${displayName}」配置了子代理名册；模式一仅在 kickoff 中作为建议委派关系，teams 默认不启用成员嵌套`);
        }
        roster.push({
            id: agentId,
            name: candidate,
            role: (note !== '' ? note : displayName).slice(0, 120),
            prompt,
            provider: provider !== '' && model !== '' ? provider : '',
            model: provider !== '' && model !== '' ? model : '',
            reasoningEffort: provider !== '' && model !== '' ? reasoningEffort : '',
            toolAllow: [...tools],
            children,
            sourceAgentId: agentId,
        });
    }
    if (roster.length === 0) return { ok: false, warnings, error: '没有可映射的 Agent' };
    let leadAgentId;
    const bindings = Array.isArray(value.bindings?.presets) ? value.bindings.presets : [];
    const standard = bindings.find((binding) => binding?.presetId === 'standard');
    if (isObject(standard) && typeof standard.agentId === 'string') leadAgentId = standard.agentId;
    return { ok: true, roster, warnings, leadAgentId };
}

/**
 * Build the mode-1 kickoff prompt. The captain creates the team, adds exactly
 * this roster, and executes the goal; the hub only observes.
 */
export function buildKickoffPrompt({ goal, roster, teamName, workspacePath }) {
    const rosterLines = roster.map((member) => {
        const route = member.provider !== '' && member.model !== '' ? `${member.provider}/${member.model}` : '继承队长';
        return [
            `### ${member.name}`,
            `- 角色：${member.role}`,
            `- 模型路由：${route}`,
            `- 执行提示词（原样传给 agent_teams_add_member 的 executionPrompt）：`,
            '```text',
            member.prompt.trim() === '' ? '（无额外提示词，按角色与会话上下文执行）' : member.prompt,
            '```',
            ...(member.children.length > 0 ? [`- 建议委派关系（仅供参考，不要擅自新增成员）：${member.children.join('、')}`] : []),
        ].join('\n');
    });
    return `你是本次协同任务的 AgentTeams 队长。请严格按下面的名册与目标执行。

## 目标
${goal}

## 团队名
${teamName}

## 工作区
${workspacePath}

## 名册（只能使用以下成员，禁止增删改名）
${rosterLines.join('\n\n')}

## 硬约束
1. 先调用 agent_teams_create({ name: "${teamName}", description: "<一句话目标>", approval: "automatic" }) 创建团队。
2. 用 agent_teams_add_member 逐个加入上面名册的成员；executionPrompt 必须原样使用对应「执行提示词」的内容，provider/model 按名册填写（为「继承队长」时省略）。
3. 用 agent_teams_create_task 把目标拆解成有依赖关系的任务，每个任务必须指派给名册成员；不要创建名册之外的成员。
4. 任务全部完成后，用 agent_teams_delete 归档团队，并给出最终交付摘要。
5. 不得读取其他会话或实例的数据；不得自行创建第二个团队；不得修改本名册。
6. 如果需要人工确认，先停下并在最终消息中说明，不要假装完成。`;
}

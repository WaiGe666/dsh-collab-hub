window.__ModuleLoader__.load({
  id: '@local/dsh-collab-hub',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const HUB_EXTENSION_ID = 'collab-hub';
    const API = '/plugins/dsh-collab-hub';

    const ZH = {
      'panel.title': '协同枢纽',
      'panel.subtitle': 'Studio 名册桥接 · 配置化流水线 · 任务看板同步',
      'nav.overview': '总览',
      'nav.templates': '流水线模板',
      'nav.instances': '实例',
      'nav.studio': 'Studio 名册',
      'nav.events': '事件流',
      'common.refresh': '刷新',
      'common.save': '保存',
      'common.cancel': '取消',
      'common.delete': '删除',
      'common.confirmDelete': '确定删除？',
      'common.open': '打开',
      'common.back': '返回',
      'common.loading': '正在读取…',
      'common.failed': '失败',
      'common.none': '暂无',
      'common.copy': '复制',
      'common.export': '导出',
      'common.import': '导入',
      'common.duplicate': '复制模板',
      'common.new': '新建',
      'deps.title': '依赖状态',
      'deps.teams': 'AgentTeams',
      'deps.board': '任务看板',
      'deps.studio': 'Studio 配置',
      'deps.session': '会话控制器',
      'deps.ready': '正常',
      'deps.absent': '未就绪',
      'quick.studio': '打开 Studio',
      'quick.board': '打开任务看板',
      'start.mode2': '启动流水线实例',
      'start.mode1': '启动 Studio 团队',
      'start.template': '模板',
      'start.goal': '目标',
      'start.workspace': '工作区',
      'start.start': '启动',
      'start.noWorkspace': '没有已注册的工作区，请先在 Harness 中打开一个工作区。',
      'start.noTemplate': '还没有模板，请先在「流水线模板」中新建或导入。',
      'start.studioLive': '读取当前 Studio 配置',
      'start.studioImport': '导入 Studio 导出 JSON',
      'start.studioPreview': '名册预览',
      'start.studioStart': '用此名册启动团队',
      'start.studioWaiting': '读取 Studio 配置后显示名册预览。',
      'instances.title': '运行实例',
      'instances.empty': '还没有实例。',
      'instances.template': '模板',
      'instances.mode': '模式',
      'instances.status': '状态',
      'instances.progress': '进度',
      'instances.started': '开始时间',
      'instances.actions': '操作',
      'instances.open': '查看',
      'instances.terminate': '终止',
      'instances.archive': '归档团队',
      'instances.captain': '队长会话',
      'instances.hitl': '人工待审核',
      'instances.hitlPrompt': '审核提示',
      'instances.approve': '通过',
      'instances.reject': '驳回',
      'instances.rejectComment': '驳回意见（必填）',
      'instances.artifacts': '产物',
      'instances.reviews': '评审',
      'instances.logs': '日志',
      'instances.snapshots': '快照',
      'instances.overview': '概览',
      'instances.state': 'State',
      'instances.noArtifacts': '还没有产物。',
      'instances.noReviews': '还没有评审记录。',
      'instances.noSnapshots': '还没有快照。',
      'instances.currentNode': '当前节点',
      'instances.iteration': '迭代',
      'instances.modeTemplate': '模板',
      'instances.filterAll': '全部',
      'instances.filterRunning': '运行中',
      'instances.filterAwaiting': '待审核',
      'instances.filterCompleted': '已完成',
      'instances.filterFailed': '失败/终止',
      'instances.search': '搜索实例（模板 / ID）',
      'instances.noMatch': '没有匹配的实例。',
      'instances.confirmTerminate': '确定终止这个实例？正在运行的成员会被中断。',
      'instances.terminateReason': '列表操作：人工终止',
      'overview.running': '运行中',
      'overview.pending': '待人工',
      'overview.completed': '已完成',
      'overview.failed': '失败/终止',
      'overview.launchHint': '选择一种启动方式：',
      'overview.pendingTitle': '待人工处理',
      'overview.noPending': '没有待人工处理的任务。',
      'overview.goHandle': '去处理',
      'overview.recentTitle': '最近实例',
      'overview.environment': '运行环境',
      'overview.quick': '快捷入口',
      'overview.viewAll': '查看全部',
      'templates.title': '流水线模板',
      'templates.empty': '还没有模板，可新建、复制或导入。',
      'templates.search': '搜索模板（名称 / ID / 描述）',
      'templates.noResults': '没有匹配的模板。',
      'templates.back': '返回',
      'templates.unsaved': '未保存',
      'templates.discard': '有未保存的修改，确定放弃？',
      'templates.tabBasic': '基本信息',
      'templates.tabRoles': '角色',
      'templates.tabNodes': '节点',
      'templates.tabJson': 'JSON 高级',
      'templates.startNode': '起始节点',
      'templates.expand': '展开',
      'templates.collapse': '收起',
      'templates.jsonHint': 'JSON 是权威视图；应用后回到表单。适合编辑 parallel branches / loop body 等高级结构。',
      'templates.formatJson': '格式化',
      'templates.edit': '编辑',
      'templates.new': '新建模板',
      'templates.json': 'JSON 高级编辑',
      'templates.form': '表单编辑',
      'templates.applyJson': '应用 JSON',
      'templates.roles': '角色',
      'templates.nodes': '节点',
      'templates.addRole': '添加角色',
      'templates.addNode': '添加节点',
      'templates.remove': '移除',
      'templates.name': '名称',
      'templates.id': 'ID',
      'templates.description': '描述',
      'templates.goalHint': '目标提示',
      'templates.roleId': '角色 ID',
      'templates.roleName': '显示名',
      'templates.roleRole': '角色定位',
      'templates.rolePrompt': '系统提示词',
      'templates.activation': '唤起策略',
      'templates.always': '常驻',
      'templates.conditional': '条件按需',
      'templates.conditionPath': '条件路径',
      'templates.conditionOp': '运算符',
      'templates.conditionValue': '比较值（JSON）',
      'templates.provider': 'Provider',
      'templates.model': 'Model',
      'templates.toolAllow': '工具白名单（逗号分隔）',
      'templates.nodeId': '节点 ID',
      'templates.nodeType': '类型',
      'templates.instruction': '指令',
      'templates.outputKey': '输出键',
      'templates.outputMode': '输出格式',
      'templates.next': '下一节点',
      'templates.approveTo': '通过后',
      'templates.rejectTo': '驳回后',
      'templates.reviewArtifacts': '审核材料（逗号分隔）',
      'templates.condition': '条件',
      'templates.then': '成立时',
      'templates.else': '不成立时',
      'templates.maxIterations': '最大轮次',
      'templates.onPass': '通过后',
      'templates.onExhausted': '达上限后',
      'templates.repairRoles': '修复角色（逗号分隔）',
      'templates.repairInstruction': '修复指令',
      'templates.loopBodyHint': '循环体（含 review 节点）请用 JSON 高级编辑。',
      'templates.summary': '结束汇总指令',
      'templates.endStatus': '结束状态',
      'templates.saved': '已保存',
      'templates.invalid': '模板校验失败',
      'events.title': '事件流',
      'events.empty': '还没有事件。',
      'studio.title': 'Studio 名册',
      'studio.hint': '只读取 Studio 的 agents/promptSets/toolSets/skillSets，不打开其面板、不占用其预设绑定。',
      'studio.roster': '映射名册',
      'studio.warnings': '映射告警',
      'studio.modelInherit': '继承队长',
      'board.openHub': '在协同枢纽查看',
      'board.awaiting': '人工待审核',
      'board.approve': '通过',
      'board.reject': '驳回',
      'board.comment': '意见',
      'badge.pending': '{count} 条人工待审核',
      'launch.title': '组别',
      'launch.template': '组别模板',
      'launch.none': '无',
      'launch.selectTitle': '选择组别模板；选“无”不启用协同枢纽',
      'launch.noDraft': '请先在输入框写目标',
      'launch.start': '启动',
      'launch.starting': '启动中…',
      'launch.started': '已启动',
      'launch.view': '查看',
      'launch.noTemplates': '还没有流水线模板，请先在协同枢纽创建',
      'launch.notReady': '协同枢纽依赖未就绪',
      'launch.workspaceHint': '启动时使用输入框内容作为目标，并使用当前会话工作区',
      'error.prefix': '操作失败：',
    };
    const EN = {
      'panel.title': 'Collaboration Hub',
      'panel.subtitle': 'Studio rosters · configurable pipelines · task board sync',
      'nav.overview': 'Overview',
      'nav.templates': 'Templates',
      'nav.instances': 'Instances',
      'nav.studio': 'Studio roster',
      'nav.events': 'Events',
      'common.refresh': 'Refresh',
      'common.save': 'Save',
      'common.cancel': 'Cancel',
      'common.delete': 'Delete',
      'common.confirmDelete': 'Delete this item?',
      'common.open': 'Open',
      'common.back': 'Back',
      'common.loading': 'Loading…',
      'common.failed': 'Failed',
      'common.none': 'None',
      'common.copy': 'Copy',
      'common.export': 'Export',
      'common.import': 'Import',
      'common.duplicate': 'Duplicate',
      'common.new': 'New',
      'deps.title': 'Dependencies',
      'deps.teams': 'AgentTeams',
      'deps.board': 'Task board',
      'deps.studio': 'Studio settings',
      'deps.session': 'Session controller',
      'deps.ready': 'Ready',
      'deps.absent': 'Not ready',
      'quick.studio': 'Open Studio',
      'quick.board': 'Open task board',
      'start.mode2': 'Start a pipeline instance',
      'start.mode1': 'Start a Studio team',
      'start.template': 'Template',
      'start.goal': 'Goal',
      'start.workspace': 'Workspace',
      'start.start': 'Start',
      'start.noWorkspace': 'No registered workspace. Open one in the Harness first.',
      'start.noTemplate': 'No template yet. Create or import one in Templates.',
      'start.studioLive': 'Read current Studio config',
      'start.studioImport': 'Import Studio export JSON',
      'start.studioPreview': 'Roster preview',
      'start.studioStart': 'Start team with this roster',
      'start.studioWaiting': 'Read the Studio config to preview the roster.',
      'instances.title': 'Instances',
      'instances.empty': 'No instances yet.',
      'instances.template': 'Template',
      'instances.mode': 'Mode',
      'instances.status': 'Status',
      'instances.progress': 'Progress',
      'instances.started': 'Started',
      'instances.actions': 'Actions',
      'instances.open': 'View',
      'instances.terminate': 'Terminate',
      'instances.archive': 'Archive team',
      'instances.captain': 'Captain session',
      'instances.hitl': 'Awaiting human',
      'instances.hitlPrompt': 'Prompt',
      'instances.approve': 'Approve',
      'instances.reject': 'Reject',
      'instances.rejectComment': 'Rejection comment (required)',
      'instances.artifacts': 'Artifacts',
      'instances.reviews': 'Reviews',
      'instances.logs': 'Logs',
      'instances.snapshots': 'Snapshots',
      'instances.overview': 'Overview',
      'instances.state': 'State',
      'instances.noArtifacts': 'No artifacts yet.',
      'instances.noReviews': 'No reviews yet.',
      'instances.noSnapshots': 'No snapshots yet.',
      'instances.currentNode': 'Current node',
      'instances.iteration': 'Iteration',
      'instances.modeTemplate': 'Template',
      'instances.filterAll': 'All',
      'instances.filterRunning': 'Running',
      'instances.filterAwaiting': 'Awaiting',
      'instances.filterCompleted': 'Completed',
      'instances.filterFailed': 'Failed/terminated',
      'instances.search': 'Search instances (template / ID)',
      'instances.noMatch': 'No matching instances.',
      'instances.confirmTerminate': 'Terminate this instance? Running members will be interrupted.',
      'instances.terminateReason': 'List action: manual termination',
      'overview.running': 'Running',
      'overview.pending': 'Awaiting',
      'overview.completed': 'Completed',
      'overview.failed': 'Failed/terminated',
      'overview.launchHint': 'Choose a launch mode:',
      'overview.pendingTitle': 'Awaiting human',
      'overview.noPending': 'Nothing awaiting human action.',
      'overview.goHandle': 'Handle',
      'overview.recentTitle': 'Recent instances',
      'overview.environment': 'Environment',
      'overview.quick': 'Quick links',
      'overview.viewAll': 'View all',
      'templates.title': 'Templates',
      'templates.empty': 'No templates yet. Create, duplicate or import one.',
      'templates.search': 'Search templates (name / ID / description)',
      'templates.noResults': 'No matching templates.',
      'templates.back': 'Back',
      'templates.unsaved': 'Unsaved',
      'templates.discard': 'Discard unsaved changes?',
      'templates.tabBasic': 'Basics',
      'templates.tabRoles': 'Roles',
      'templates.tabNodes': 'Nodes',
      'templates.tabJson': 'JSON advanced',
      'templates.startNode': 'Start node',
      'templates.expand': 'Expand',
      'templates.collapse': 'Collapse',
      'templates.jsonHint': 'JSON is the authoritative view; applying it returns to the form. Use it for parallel branches / loop body and other advanced structures.',
      'templates.formatJson': 'Format',
      'templates.edit': 'Edit',
      'templates.new': 'New template',
      'templates.json': 'JSON editor',
      'templates.form': 'Form editor',
      'templates.applyJson': 'Apply JSON',
      'templates.roles': 'Roles',
      'templates.nodes': 'Nodes',
      'templates.addRole': 'Add role',
      'templates.addNode': 'Add node',
      'templates.remove': 'Remove',
      'templates.name': 'Name',
      'templates.id': 'ID',
      'templates.description': 'Description',
      'templates.goalHint': 'Goal hint',
      'templates.roleId': 'Role ID',
      'templates.roleName': 'Display name',
      'templates.roleRole': 'Role title',
      'templates.rolePrompt': 'System prompt',
      'templates.activation': 'Activation',
      'templates.always': 'Always',
      'templates.conditional': 'Conditional',
      'templates.conditionPath': 'Condition path',
      'templates.conditionOp': 'Operator',
      'templates.conditionValue': 'Compare value (JSON)',
      'templates.provider': 'Provider',
      'templates.model': 'Model',
      'templates.toolAllow': 'Tool allow-list (comma separated)',
      'templates.nodeId': 'Node ID',
      'templates.nodeType': 'Type',
      'templates.instruction': 'Instruction',
      'templates.outputKey': 'Output key',
      'templates.outputMode': 'Output mode',
      'templates.next': 'Next',
      'templates.approveTo': 'Approve →',
      'templates.rejectTo': 'Reject →',
      'templates.reviewArtifacts': 'Review artifacts (comma separated)',
      'templates.condition': 'Condition',
      'templates.then': 'Then',
      'templates.else': 'Else',
      'templates.maxIterations': 'Max iterations',
      'templates.onPass': 'Pass →',
      'templates.onExhausted': 'Exhausted →',
      'templates.repairRoles': 'Repair roles (comma separated)',
      'templates.repairInstruction': 'Repair instruction',
      'templates.loopBodyHint': 'Edit the loop body (including the review node) in the JSON editor.',
      'templates.summary': 'End summary instruction',
      'templates.endStatus': 'End status',
      'templates.saved': 'Saved',
      'templates.invalid': 'Template validation failed',
      'events.title': 'Events',
      'events.empty': 'No events yet.',
      'studio.title': 'Studio roster',
      'studio.hint': 'Reads only agents/promptSets/toolSets/skillSets; never opens the Studio panel or binds a preset.',
      'studio.roster': 'Mapped roster',
      'studio.warnings': 'Mapping warnings',
      'studio.modelInherit': 'inherit captain',
      'board.openHub': 'Open in Collaboration Hub',
      'board.awaiting': 'Awaiting human',
      'board.approve': 'Approve',
      'board.reject': 'Reject',
      'board.comment': 'Comment',
      'badge.pending': '{count} awaiting human',
      'launch.title': 'Group',
      'launch.template': 'Group template',
      'launch.none': 'None',
      'launch.selectTitle': 'Choose a group template; None leaves Collaboration Hub off',
      'launch.noDraft': 'Type the goal in the composer first',
      'launch.start': 'Start',
      'launch.starting': 'Starting…',
      'launch.started': 'Started',
      'launch.view': 'View',
      'launch.noTemplates': 'No pipeline template yet — create one in Collaboration Hub',
      'launch.notReady': 'Collaboration Hub dependencies are not ready',
      'launch.workspaceHint': 'Starts with the composer text as the goal and the current session workspace',
      'error.prefix': 'Failed: ',
    };

    const T = {
      bg: 'var(--dsw-alias-bg-layer-1)',
      bg2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l2)',
      text: 'var(--dsw-alias-label-primary)',
      sub: 'var(--dsw-alias-label-secondary)',
      brand: 'var(--dsw-alias-brand-primary)',
      ok: 'var(--dsw-alias-state-success-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      err: 'var(--dsw-alias-state-error-primary)',
      idle: 'var(--dsw-alias-state-idle-primary)',
    };
    const btn = {
      appearance: 'none',
      border: `1px solid ${T.border}`,
      background: T.bg2,
      color: T.text,
      borderRadius: '8px',
      padding: '5px 10px',
      font: 'inherit',
      fontSize: '12px',
      cursor: 'pointer',
    };
    const S = {
      page: { padding: '24px', maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px', color: T.text },
      card: { border: `1px solid ${T.border}`, background: T.bg, borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' },
      row: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' },
      between: { display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
      btn,
      btnPrimary: { ...btn, background: T.brand, borderColor: T.brand, color: '#fff' },
      btnDanger: { ...btn, color: T.err, borderColor: T.err },
      input: { border: `1px solid ${T.border}`, background: T.bg2, color: T.text, borderRadius: '8px', padding: '6px 8px', font: 'inherit', fontSize: '13px', width: '100%', boxSizing: 'border-box' },
      textarea: { border: `1px solid ${T.border}`, background: T.bg2, color: T.text, borderRadius: '8px', padding: '8px', font: 'inherit', fontSize: '13px', width: '100%', boxSizing: 'border-box', minHeight: '68px', resize: 'vertical' },
      label: { display: 'block', fontSize: '12px', color: T.sub, marginBottom: '3px' },
      hint: { fontSize: '11px', color: T.sub, marginTop: '2px' },
      chip: { display: 'inline-flex', gap: '4px', alignItems: 'center', border: `1px solid ${T.border}`, borderRadius: '999px', padding: '2px 9px', fontSize: '11px' },
      pre: { margin: 0, padding: '10px', background: T.bg2, borderRadius: '8px', overflow: 'auto', maxHeight: '340px', fontSize: '12px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
      table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
      th: { textAlign: 'left', padding: '6px 8px', color: T.sub, fontWeight: 500, borderBottom: `1px solid ${T.border}` },
      td: { padding: '6px 8px', borderBottom: `1px solid ${T.border}`, verticalAlign: 'top' },
      tabs: { display: 'flex', gap: '4px', borderBottom: `1px solid ${T.border}`, paddingBottom: '6px', flexWrap: 'wrap' },
      tab: { ...btn, borderColor: 'transparent', background: 'transparent' },
      tabActive: { ...btn, borderColor: T.border, background: T.bg2, fontWeight: 600 },
      code: { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace' },
    };

    let boundT = (key) => (ZH[key] ?? key);
    let selectPanel;
    const hub = {
      snapshot: { status: 'idle', data: undefined, error: undefined, events: [] },
      listeners: new Set(),
      timer: undefined,
      es: undefined,
      refreshTimer: undefined,
      get: () => hub.snapshot,
      set(patch) {
        hub.snapshot = { ...hub.snapshot, ...patch };
        for (const listener of hub.listeners) listener();
      },
      subscribe(listener) {
        hub.listeners.add(listener);
        if (hub.listeners.size === 1) hub.start();
        return () => {
          hub.listeners.delete(listener);
          if (hub.listeners.size === 0) hub.stop();
        };
      },
      start() {
        if (hub.timer !== undefined) return;
        void hub.refresh();
        hub.timer = setInterval(() => void hub.refresh(), 8_000);
        if (typeof hub.timer.unref === 'function') hub.timer.unref();
        hub.connect();
      },
      stop() {
        if (hub.timer !== undefined) clearInterval(hub.timer);
        hub.timer = undefined;
        if (hub.refreshTimer !== undefined) clearTimeout(hub.refreshTimer);
        hub.refreshTimer = undefined;
        hub.disconnect();
      },
      async refresh() {
        try {
          const data = await api(`${API}/state`);
          hub.set({ status: 'ready', data, error: undefined });
        } catch (error) {
          hub.set({ status: 'failed', error: messageOf(error) });
        }
      },
      scheduleRefresh() {
        if (hub.refreshTimer !== undefined) return;
        hub.refreshTimer = setTimeout(() => {
          hub.refreshTimer = undefined;
          void hub.refresh();
        }, 350);
      },
      connect() {
        if (typeof EventSource !== 'function' || hub.es !== undefined) return;
        try {
          const source = new EventSource(`${API}/events`);
          hub.es = source;
          const types = ['teamCreated', 'taskUpdate', 'memberLog', 'taskFinished', 'taskError', 'instanceStarted', 'nodeEntered', 'nodeCompleted', 'hitlWaiting', 'hitlResolved', 'snapshotSaved', 'instanceEnded'];
          const onEvent = (type) => (message) => {
            let event;
            try {
              event = JSON.parse(message.data);
            } catch {
              return;
            }
            const events = [...hub.snapshot.events, event].slice(-300);
            hub.set({ events });
            if (type !== 'memberLog' && !(type === 'taskUpdate' && event.payload?.log !== undefined)) hub.scheduleRefresh();
          };
          for (const type of types) source.addEventListener(type, onEvent(type));
          source.onerror = () => {
            // EventSource retries automatically; the polling timer is the fallback.
          };
        } catch {
          hub.es = undefined;
        }
      },
      disconnect() {
        try {
          hub.es?.close();
        } catch {
          // ignore
        }
        hub.es = undefined;
      },
    };
    const subscribeHub = (listener) => hub.subscribe(listener);
    const getHub = () => hub.snapshot;
    function useHub() {
      return React.useSyncExternalStore(subscribeHub, getHub, getHub);
    }
    const ui = {
      snapshot: { instanceId: undefined, tab: 'overview' },
      listeners: new Set(),
      get: () => ui.snapshot,
      subscribe(listener) {
        ui.listeners.add(listener);
        return () => ui.listeners.delete(listener);
      },
      set(patch) {
        ui.snapshot = { ...ui.snapshot, ...patch };
        for (const listener of ui.listeners) listener();
      },
    };
    const subscribeUi = (listener) => ui.subscribe(listener);
    const getUi = () => ui.snapshot;
    function useUi() {
      return React.useSyncExternalStore(subscribeUi, getUi, getUi);
    }
    function openInstance(instanceId) {
      ui.set({ instanceId, tab: 'instances' });
      try {
        selectPanel?.('collab-hub');
      } catch {
        // navigation is best-effort
      }
    }
    async function api(path, options = {}) {
      const init = { cache: 'no-store', ...options };
      if (init.body !== undefined && typeof init.body !== 'string') init.body = JSON.stringify(init.body);
      init.headers = { ...(init.body === undefined ? {} : { 'content-type': 'application/json' }), ...(init.headers ?? {}) };
      const response = await fetch(path, init);
      let data;
      try {
        data = await response.json();
      } catch {
        data = { ok: false, message: `HTTP ${response.status}` };
      }
      if (!response.ok || data?.ok === false) {
        const error = new Error(data?.message ?? data?.error ?? `HTTP ${response.status}`);
        error.code = data?.code;
        error.errors = data?.errors;
        throw error;
      }
      return data;
    }
    const messageOf = (error) => (error instanceof Error ? error.message : String(error));
    function tr(key, params) {
      const template = boundT(key) ?? ZH[key] ?? key;
      return params === undefined ? template : template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
    }
    function fmtTime(ts) {
      if (typeof ts !== 'number' || ts <= 0) return '';
      try {
        return new Date(ts).toLocaleString();
      } catch {
        return String(ts);
      }
    }
    function statusColor(status) {
      if (status === 'completed') return T.ok;
      if (status === 'failed' || status === 'terminated') return T.err;
      if (status === 'awaiting_human') return T.warn;
      if (status === 'running') return T.brand;
      return T.idle;
    }
    function shortId(id) {
      return String(id ?? '').replace(/^session-/, '').slice(-8);
    }
    function Btn({ children, onClick, disabled, primary, danger, title, style }) {
      return h('button', {
        type: 'button',
        title,
        disabled,
        onClick,
        style: { ...(primary ? S.btnPrimary : danger ? S.btnDanger : S.btn), opacity: disabled ? 0.5 : 1, ...(style ?? {}) },
      }, children);
    }
    function Field({ label, hint, children, style }) {
      return h('label', { style: { display: 'block', ...(style ?? {}) } }, [
        h('span', { key: 'l', style: S.label }, label),
        children,
        hint === undefined ? null : h('div', { key: 'h', style: S.hint }, hint),
      ]);
    }
    function TextInput({ value, onChange, placeholder, disabled }) {
      return h('input', { value: value ?? '', disabled, placeholder, onChange: (event) => onChange(event.target.value), style: S.input });
    }
    function TextArea({ value, onChange, rows, placeholder }) {
      return h('textarea', { value: value ?? '', rows: rows ?? 3, placeholder, onChange: (event) => onChange(event.target.value), style: S.textarea });
    }
    function MenuSelect({ value, onChange, options, placeholder, disabled, width, style }) {
      const [open, setOpen] = React.useState(false);
      const [menuPos, setMenuPos] = React.useState(undefined);
      const buttonRef = React.useRef(null);
      const menuRef = React.useRef(null);
      React.useEffect(() => {
        if (!open) return undefined;
        const close = () => setOpen(false);
        const onPointer = (event) => {
          if (buttonRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
          close();
        };
        const onKey = (event) => {
          if (event.key === 'Escape') close();
        };
        document.addEventListener('mousedown', onPointer, true);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', close);
        return () => {
          document.removeEventListener('mousedown', onPointer, true);
          document.removeEventListener('keydown', onKey);
          window.removeEventListener('resize', close);
        };
      }, [open]);
      const list = options ?? [];
      const current = list.find((option) => option.value === value);
      const openMenu = () => {
        if (disabled) return;
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect !== undefined) {
          const menuWidth = Math.max(rect.width, 180);
          const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
          const spaceBelow = window.innerHeight - rect.bottom;
          const up = spaceBelow < 240 && rect.top > 260;
          setMenuPos({
            left,
            width: menuWidth,
            top: up ? undefined : rect.bottom + 4,
            bottom: up ? window.innerHeight - rect.top + 4 : undefined,
            maxHeight: Math.min(300, up ? rect.top - 12 : spaceBelow - 12),
          });
        }
        setOpen(true);
      };
      const choose = (option) => {
        if (option.disabled) return;
        onChange(option.value);
        setOpen(false);
      };
      return h('span', { style: { display: 'inline-block', width: width ?? '100%', ...(style ?? {}) } }, [
        h('button', {
          ref: buttonRef,
          type: 'button',
          disabled,
          onClick: () => {
            if (open) {
              setOpen(false);
              return;
            }
            openMenu();
          },
          style: {
            ...S.input,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            textAlign: 'left',
            opacity: disabled ? 0.5 : 1,
          },
        }, [
          h('span', { key: 'label', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, current?.label ?? placeholder ?? ''),
          h('span', { key: 'chev', style: { fontSize: '10px', opacity: 0.7, flex: '0 0 auto' } }, '▼'),
        ]),
        open ? h('div', {
          ref: menuRef,
          style: {
            position: 'fixed',
            zIndex: 1200,
            left: menuPos?.left ?? 8,
            top: menuPos?.top,
            bottom: menuPos?.bottom,
            width: menuPos?.width ?? 200,
            maxHeight: menuPos?.maxHeight ?? 280,
            overflowY: 'auto',
            padding: '4px',
            background: T.bg,
            border: `1px solid ${T.border}`,
            borderRadius: '8px',
            boxShadow: '0 10px 28px rgba(0,0,0,0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          },
        }, list.map((option) => h('button', {
          key: String(option.value),
          type: 'button',
          disabled: option.disabled,
          title: option.title ?? option.label,
          onClick: () => choose(option),
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            width: '100%',
            padding: '6px 8px',
            border: 'none',
            borderRadius: '5px',
            background: option.value === value ? T.bg2 : 'transparent',
            color: option.value === value ? T.brand : T.text,
            fontSize: '12px',
            textAlign: 'left',
            cursor: option.disabled ? 'not-allowed' : 'pointer',
            opacity: option.disabled ? 0.45 : 1,
            whiteSpace: 'nowrap',
          },
        }, [
          h('span', { key: 'check', style: { width: '12px', color: T.brand } }, option.value === value ? '✓' : ''),
          h('span', { key: 'label', style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, option.label),
        ]))) : null,
      ]);
    }
    function MenuButton({ label = '⋯', items, disabled, title, style }) {
      const [open, setOpen] = React.useState(false);
      const [menuPos, setMenuPos] = React.useState(undefined);
      const buttonRef = React.useRef(null);
      const menuRef = React.useRef(null);
      React.useEffect(() => {
        if (!open) return undefined;
        const close = () => setOpen(false);
        const onPointer = (event) => {
          if (buttonRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
          close();
        };
        const onKey = (event) => {
          if (event.key === 'Escape') close();
        };
        document.addEventListener('mousedown', onPointer, true);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', close);
        return () => {
          document.removeEventListener('mousedown', onPointer, true);
          document.removeEventListener('keydown', onKey);
          window.removeEventListener('resize', close);
        };
      }, [open]);
      const openMenu = () => {
        if (disabled) return;
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect !== undefined) {
          const menuWidth = 180;
          const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
          const spaceBelow = window.innerHeight - rect.bottom;
          const up = spaceBelow < 200 && rect.top > 220;
          setMenuPos({
            left,
            width: menuWidth,
            top: up ? undefined : rect.bottom + 4,
            bottom: up ? window.innerHeight - rect.top + 4 : undefined,
            maxHeight: Math.min(280, up ? rect.top - 12 : spaceBelow - 12),
          });
        }
        setOpen(true);
      };
      return h('span', { style: { display: 'inline-flex' } }, [
        h('button', {
          ref: buttonRef,
          type: 'button',
          disabled,
          title,
          onClick: (event) => {
            event.stopPropagation();
            if (open) {
              setOpen(false);
              return;
            }
            openMenu();
          },
          style: { ...S.btn, padding: '2px 8px', ...(style ?? {}) },
        }, label),
        open ? h('div', {
          ref: menuRef,
          style: {
            position: 'fixed',
            zIndex: 1200,
            left: menuPos?.left ?? 8,
            top: menuPos?.top,
            bottom: menuPos?.bottom,
            width: menuPos?.width ?? 180,
            maxHeight: menuPos?.maxHeight ?? 280,
            overflowY: 'auto',
            padding: '4px',
            background: T.bg,
            border: `1px solid ${T.border}`,
            borderRadius: '8px',
            boxShadow: '0 10px 28px rgba(0,0,0,0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          },
        }, (items ?? []).map((item, index) => item.separator === true
          ? h('div', { key: `sep-${index}`, style: { height: '1px', background: T.border, margin: '3px 4px' } })
          : h('button', {
              key: item.key ?? `${item.label}-${index}`,
              type: 'button',
              disabled: item.disabled,
              onClick: (event) => {
                event.stopPropagation();
                setOpen(false);
                item.onSelect?.();
              },
              style: {
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                padding: '6px 8px',
                border: 'none',
                borderRadius: '5px',
                background: 'transparent',
                color: item.danger ? T.err : T.text,
                fontSize: '12px',
                textAlign: 'left',
                cursor: item.disabled ? 'not-allowed' : 'pointer',
                opacity: item.disabled ? 0.45 : 1,
                whiteSpace: 'nowrap',
              },
            }, item.label))) : null,
      ]);
    }
    function Select(props) {
      return h(MenuSelect, props);
    }
    function StatusChip({ status }) {
      return h('span', { style: { ...S.chip, color: statusColor(status), borderColor: statusColor(status) } }, status);
    }
    function ErrorBox({ error }) {
      if (error === undefined || error === null || error === '') return null;
      return h('div', { style: { ...S.card, borderColor: T.err, color: T.err, fontSize: '12px', padding: '10px' } }, `${tr('error.prefix')}${messageOf(error)}`);
    }
    function Section({ title, actions, children }) {
      return h('section', { style: S.card }, [
        h('div', { key: 'head', style: S.between }, [
          h('strong', { key: 't', style: { fontSize: '14px' } }, title),
          h('div', { key: 'a', style: S.row }, actions ?? null),
        ]),
        children,
      ]);
    }
    function Pre({ value }) {
      const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      return h('pre', { style: { ...S.pre, ...S.code } }, text);
    }
    function MetricCard({ label, value, tone, hint, onClick }) {
      return h('button', {
        type: 'button',
        onClick,
        style: {
          ...S.card,
          flex: '1 1 140px',
          minWidth: '140px',
          padding: '12px 14px',
          gap: '2px',
          textAlign: 'left',
          cursor: onClick === undefined ? 'default' : 'pointer',
          borderColor: tone === undefined ? T.border : tone,
        },
      }, [
        h('span', { key: 'l', style: { fontSize: '11px', color: T.sub } }, label),
        h('strong', { key: 'v', style: { fontSize: '22px', lineHeight: 1.1, color: tone ?? T.text } }, String(value ?? 0)),
        hint === undefined ? null : h('span', { key: 'h', style: { ...S.hint, margin: 0 } }, hint),
      ]);
    }
    function InstanceList({ instances, t, openInstance, onAction }) {
      if (instances.length === 0) return h('div', { style: S.hint }, tr('instances.empty'));
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, instances.map((instance) => {
        const progress = instance.progress ?? { done: 0, total: 0 };
        const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
        const color = statusColor(instance.status);
        const active = ['running', 'awaiting_human', 'queued'].includes(instance.status);
        return h('div', {
          key: instance.instanceId,
          style: {
            ...S.card,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '12px 14px',
            borderColor: instance.status === 'awaiting_human' ? T.warn : T.border,
            cursor: 'pointer',
          },
          onClick: () => openInstance?.(instance.instanceId),
        }, [
          h('div', { key: 'main', style: { minWidth: 0, flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '5px' } }, [
            h('div', { key: 'line', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
              h('strong', { key: 'n', style: { fontSize: '13px' } }, instance.templateName ?? instance.templateId ?? 'Studio'),
              h('span', { key: 'm', style: { ...S.chip, fontSize: '11px' } }, instance.mode === 'studio' ? 'Studio' : tr('instances.modeTemplate')),
              h(StatusChip, { key: 's', status: instance.status }),
              instance.status === 'awaiting_human' ? h('span', { key: 'h', style: { ...S.chip, fontSize: '11px', color: T.warn, borderColor: T.warn } }, tr('instances.hitl')) : null,
            ]),
            h('div', { key: 'meta', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: T.sub } }, [
              h('span', { key: 'id', style: S.code }, shortId(instance.instanceId)),
              instance.current?.nodeId === undefined ? null : h('span', { key: 'node' }, `${tr('instances.currentNode')} ${instance.current.nodeId}`),
              h('span', { key: 'time' }, fmtTime(instance.updatedAt ?? instance.startedAt)),
            ]),
            h('div', { key: 'progress', style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
              h('div', { key: 'bar', style: { flex: '0 1 260px', height: '4px', borderRadius: '999px', background: T.bg2, overflow: 'hidden' } },
                h('div', { key: 'fill', style: { width: `${percent}%`, height: '100%', background: color } })),
              h('span', { key: 'n', style: { fontSize: '11px', color: T.sub } }, `${progress.done ?? 0}/${progress.total ?? 0}`),
            ]),
          ]),
          h('div', { key: 'actions', style: { display: 'flex', alignItems: 'center', gap: '6px', flex: '0 0 auto' }, onClick: (event) => event.stopPropagation() }, [
            h(Btn, { key: 'open', onClick: () => openInstance?.(instance.instanceId) }, tr('instances.open')),
            active && onAction !== undefined ? h(MenuButton, {
              key: 'more',
              label: '⋯',
              title: '实例操作',
              items: [{ label: tr('instances.terminate'), danger: true, onSelect: () => onAction(instance, 'terminate') }],
            }) : null,
          ]),
        ]);
      }));
    }
    function jump(panelId) {
      try {
        selectPanel?.(panelId);
      } catch {
        // ignore
      }
    }

    function HubApp(props) {
      const snapshot = useHub();
      const selected = useUi();
      const t = props.t ?? boundT;
      const [tab, setTab] = React.useState('overview');
      React.useEffect(() => {
        if (selected.instanceId !== undefined) setTab('instances');
      }, [selected.instanceId]);
      const data = snapshot.data;
      const tabs = [
        ['overview', 'nav.overview'],
        ['templates', 'nav.templates'],
        ['instances', 'nav.instances'],
        ['studio', 'nav.studio'],
        ['events', 'nav.events'],
      ];
      const open = (instanceId) => {
        ui.set({ instanceId, tab: 'instances' });
        setTab('instances');
      };
      let body;
      if (selected.instanceId !== undefined) {
        body = h(InstanceDetail, { key: 'detail', instanceId: selected.instanceId, t, onBack: () => ui.set({ instanceId: undefined }) });
      } else if (tab === 'overview') {
        body = h(Overview, { key: 'overview', data, snapshot, t, openInstance: open, onTab: setTab });
      } else if (tab === 'templates') {
        body = h(TemplatesPage, { key: 'templates', data, t, onChanged: () => void hub.refresh() });
      } else if (tab === 'instances') {
        body = h(InstancesPage, { key: 'instances', data, t, openInstance: open });
      } else if (tab === 'studio') {
        body = h(StudioPage, { key: 'studio', data, t, onStarted: open });
      } else {
        body = h(EventsPage, { key: 'events', snapshot, t });
      }
      return h('div', { style: S.page }, [
        h('div', { key: 'head', style: S.between }, [
          h('div', { key: 'title' }, [
            h('h1', { key: 'h', style: { margin: 0, fontSize: '22px', fontWeight: 600 } }, tr('panel.title')),
            h('p', { key: 'p', style: { margin: '4px 0 0', fontSize: '12px', color: T.sub } }, tr('panel.subtitle')),
          ]),
          h('div', { key: 'actions', style: S.row }, [
            h(Btn, { key: 'refresh', onClick: () => void hub.refresh() }, tr('common.refresh')),
            h(Btn, { key: 'studio', onClick: () => jump('agent-studio') }, tr('quick.studio')),
            h(Btn, { key: 'board', onClick: () => jump('task-board') }, tr('quick.board')),
          ]),
        ]),
        h('div', { key: 'tabs', style: S.tabs }, tabs.map(([id, label]) => h('button', {
          key: id,
          type: 'button',
          style: tab === id ? S.tabActive : S.tab,
          onClick: () => {
            setTab(id);
            ui.set({ instanceId: undefined });
          },
        }, tr(label)))),
        snapshot.status === 'failed' ? h(ErrorBox, { key: 'e', error: snapshot.error }) : null,
        body,
      ]);
    }

    function Overview({ data, snapshot, t, openInstance, onTab }) {
      const [phase, setPhase] = React.useState('mode2');
      const instances = data?.instances ?? [];
      const pending = instances.filter((instance) => instance.status === 'awaiting_human');
      const running = instances.filter((instance) => instance.status === 'running' || instance.status === 'queued').length;
      const completed = instances.filter((instance) => instance.status === 'completed').length;
      const failed = instances.filter((instance) => instance.status === 'failed' || instance.status === 'terminated').length;
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
        h('div', { key: 'metrics', style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
          h(MetricCard, { key: 'run', label: tr('overview.running'), value: running, tone: T.brand, onClick: () => onTab('instances') }),
          h(MetricCard, { key: 'pending', label: tr('overview.pending'), value: pending.length, tone: pending.length > 0 ? T.warn : T.sub, onClick: () => onTab('instances') }),
          h(MetricCard, { key: 'done', label: tr('overview.completed'), value: completed, tone: T.ok, onClick: () => onTab('instances') }),
          h(MetricCard, { key: 'fail', label: tr('overview.failed'), value: failed, tone: failed > 0 ? T.err : T.sub, onClick: () => onTab('instances') }),
        ]),
        h('div', { key: 'launch', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
          h('span', { key: 'hint', style: S.hint }, tr('overview.launchHint')),
          h(Btn, { key: 'm2', primary: phase === 'mode2', onClick: () => setPhase('mode2') }, tr('start.mode2')),
          h(Btn, { key: 'm1', primary: phase === 'mode1', onClick: () => setPhase('mode1') }, tr('start.mode1')),
        ]),
        phase === 'mode2'
          ? h(StartTemplate, { key: 'm2', data, t, onStarted: openInstance })
          : h(StartStudio, { key: 'm1', data, t, onStarted: openInstance }),
        h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: '12px' } }, [
          h(Section, {
            key: 'pending',
            title: tr('overview.pendingTitle'),
            actions: [h(Btn, { key: 'all', onClick: () => onTab('instances') }, tr('overview.viewAll'))],
          }, pending.length === 0
            ? h('div', { key: 'empty', style: S.hint }, tr('overview.noPending'))
            : pending.map((instance) => h('div', {
                key: instance.instanceId,
                style: { ...S.card, padding: '10px', borderColor: T.warn, cursor: 'pointer' },
                onClick: () => openInstance(instance.instanceId),
              }, [
                h('div', { key: 'head', style: S.between }, [
                  h('strong', { key: 'n', style: { fontSize: '13px' } }, instance.templateName ?? instance.templateId ?? 'Studio'),
                  h('span', { key: 's', style: { ...S.chip, color: T.warn, borderColor: T.warn } }, tr('instances.hitl')),
                ]),
                h('div', { key: 'p', style: { fontSize: '12px', color: T.sub, whiteSpace: 'pre-wrap' } }, instance.hitl?.prompt ?? tr('instances.hitl')),
                h('div', { key: 'a', style: S.row }, [
                  h(Btn, { key: 'go', primary: true, onClick: (event) => { event.stopPropagation(); openInstance(instance.instanceId); } }, tr('overview.goHandle')),
                ]),
              ]))),
          h(Section, {
            key: 'recent',
            title: tr('overview.recentTitle'),
            actions: [h(Btn, { key: 'all', onClick: () => onTab('instances') }, tr('overview.viewAll'))],
          }, h(InstanceList, { instances: instances.slice(0, 5), t, openInstance })),
          h(Section, { key: 'env', title: tr('overview.environment') }, [
            h('div', { key: 'chips', style: S.row }, dependencyChips(data)),
            data === undefined ? h('div', { key: 'loading', style: S.hint }, tr('common.loading')) : null,
          ]),
          h(Section, { key: 'quick', title: tr('overview.quick') }, [
            h('div', { key: 'row', style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, [
              h(Btn, { key: 'studio', onClick: () => jump('agent-studio') }, tr('quick.studio')),
              h(Btn, { key: 'board', onClick: () => jump('task-board') }, tr('quick.board')),
              h(Btn, { key: 'templates', onClick: () => onTab('templates') }, tr('nav.templates')),
            ]),
          ]),
        ]),
      ]);
    }

    function dependencyChips(data) {
      const caps = data?.capabilities ?? {};
      const rows = [
        [tr('deps.teams'), caps.teams === true],
        [tr('deps.board'), caps.taskBoard === true],
        [tr('deps.studio'), caps.studio === true],
        [tr('deps.session'), caps.sessionController === true],
      ];
      return rows.map(([label, ready]) => h('span', {
        key: label,
        style: { ...S.chip, color: ready ? T.ok : T.warn, borderColor: ready ? T.ok : T.warn },
      }, `${ready ? '●' : '○'} ${label} · ${ready ? tr('deps.ready') : tr('deps.absent')}`));
    }

    function StartTemplate({ data, t, onStarted }) {
      const templates = data?.templates ?? [];
      const workspaces = data?.workspaces ?? [];
      const [templateId, setTemplateId] = React.useState('');
      const [goal, setGoal] = React.useState('');
      const [workspaceId, setWorkspaceId] = React.useState('');
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      React.useEffect(() => {
        if (templateId === '' && templates.length > 0) setTemplateId(templates[0].id);
      }, [templates, templateId]);
      React.useEffect(() => {
        if (workspaceId === '' && workspaces.length > 0) setWorkspaceId(workspaces[0].workspaceId);
      }, [workspaces, workspaceId]);
      const start = async () => {
        setBusy(true);
        setError(undefined);
        try {
          const result = await api(`${API}/instance`, {
            method: 'POST',
            body: { mode: 'template', templateId, goal, workspaceId },
          });
          onStarted?.(result.instance.instanceId);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      return h(Section, { title: tr('start.mode2') }, [
        h(ErrorBox, { key: 'e', error }),
        templates.length === 0
          ? h('div', { key: 'empty', style: S.hint }, tr('start.noTemplate'))
          : h('div', { key: 'form', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
              h(Field, { key: 'tpl', label: tr('start.template') }, h(Select, {
                value: templateId,
                onChange: setTemplateId,
                options: templates.map((template) => ({ value: template.id, label: `${template.name} (${template.roles} 角色 / ${template.nodes} 节点)` })),
              })),
              h(Field, { key: 'goal', label: tr('start.goal') }, h(TextArea, { value: goal, onChange: setGoal, rows: 3, placeholder: '例如：纺纱车间工单流转与坯布质检模块' })),
              workspaces.length === 0
                ? h('div', { key: 'ws0', style: S.hint }, tr('start.noWorkspace'))
                : h(Field, { key: 'ws', label: tr('start.workspace') }, h(Select, {
                    value: workspaceId,
                    onChange: setWorkspaceId,
                    options: workspaces.map((workspace) => ({ value: workspace.workspaceId, label: `${workspace.title} · ${workspace.path}` })),
                  })),
              h('div', { key: 'actions', style: S.row }, [
                h(Btn, { key: 'start', primary: true, disabled: busy || goal.trim() === '' || templateId === '' || workspaceId === '', onClick: () => void start() }, tr('start.start')),
              ]),
            ]),
      ]);
    }

    function StartStudio({ data, t, onStarted }) {
      const workspaces = data?.workspaces ?? [];
      const [preview, setPreview] = React.useState(undefined);
      const [document, setDocument] = React.useState(undefined);
      const [goal, setGoal] = React.useState('');
      const [title, setTitle] = React.useState('');
      const [workspaceId, setWorkspaceId] = React.useState('');
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      React.useEffect(() => {
        if (workspaceId === '' && workspaces.length > 0) setWorkspaceId(workspaces[0].workspaceId);
      }, [workspaces, workspaceId]);
      const load = async (payload) => {
        setBusy(true);
        setError(undefined);
        try {
          const result = await api(`${API}/studio/preview`, { method: 'POST', body: payload ?? {} });
          setPreview(result);
          setDocument(payload?.document);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const importFile = async (file) => {
        if (file === undefined) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          await load({ document: parsed });
        } catch (failure) {
          setError(failure);
        }
      };
      const start = async () => {
        setBusy(true);
        setError(undefined);
        try {
          const result = await api(`${API}/instance`, {
            method: 'POST',
            body: {
              mode: 'studio',
              goal,
              title: title.trim() === '' ? undefined : title,
              workspaceId,
              ...(document === undefined ? { source: 'live' } : { document }),
            },
          });
          onStarted?.(result.instance.instanceId);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      return h(Section, { title: tr('start.mode1') }, [
        h(ErrorBox, { key: 'e', error }),
        h('div', { key: 'sources', style: S.row }, [
          h(Btn, { key: 'live', onClick: () => void load({}) }, tr('start.studioLive')),
          h('label', { key: 'import', style: { ...S.btn, display: 'inline-flex', alignItems: 'center' } }, [
            tr('start.studioImport'),
            h('input', {
              key: 'f', type: 'file', accept: 'application/json,.json', style: { display: 'none' },
              onChange: (event) => void importFile(event.target.files?.[0]),
            }),
          ]),
        ]),
        preview === undefined
          ? h('div', { key: 'wait', style: S.hint }, tr('start.studioWaiting'))
          : h('div', { key: 'preview', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
              h('div', { key: 'meta', style: S.hint }, `${tr('start.studioPreview')} · ${preview.source} · ${(preview.roster ?? []).length} 角色`),
              (preview.roster ?? []).map((member) => h('div', { key: member.name, style: S.row }, [
                h('span', { key: 'n', style: { ...S.chip, color: T.brand, borderColor: T.brand } }, member.name),
                h('span', { key: 'r', style: { fontSize: '12px', color: T.sub } }, member.role),
                h('span', { key: 'm', style: { fontSize: '11px', color: T.sub } }, member.provider !== '' ? `${member.provider}/${member.model}` : tr('studio.modelInherit')),
              ])),
              (preview.warnings ?? []).length === 0 ? null : h('details', { key: 'w' }, [
                h('summary', { key: 's', style: { cursor: 'pointer', fontSize: '12px', color: T.warn } }, `${tr('studio.warnings')} (${preview.warnings.length})`),
                h('ul', { key: 'l', style: { margin: '6px 0 0 16px', fontSize: '11px', color: T.sub } }, preview.warnings.map((warning, index) => h('li', { key: index }, warning))),
              ]),
            ]),
        h(Field, { key: 'goal', label: tr('start.goal') }, h(TextArea, { value: goal, onChange: setGoal, rows: 3 })),
        h(Field, { key: 'title', label: tr('templates.name') }, h(TextInput, { value: title, onChange: setTitle, placeholder: 'Studio 团队' })),
        workspaces.length === 0
          ? h('div', { key: 'ws0', style: S.hint }, tr('start.noWorkspace'))
          : h(Field, { key: 'ws', label: tr('start.workspace') }, h(Select, {
              value: workspaceId,
              onChange: setWorkspaceId,
              options: workspaces.map((workspace) => ({ value: workspace.workspaceId, label: `${workspace.title} · ${workspace.path}` })),
            })),
        h('div', { key: 'actions', style: S.row }, [
          h(Btn, {
            key: 'start', primary: true,
            disabled: busy || goal.trim() === '' || workspaceId === '' || preview === undefined || preview.ok !== true,
            onClick: () => void start(),
          }, tr('start.studioStart')),
        ]),
      ]);
    }

    function InstancesPage({ data, t, openInstance }) {
      const instances = data?.instances ?? [];
      const [filter, setFilter] = React.useState('all');
      const [query, setQuery] = React.useState('');
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      const needle = query.trim().toLowerCase();
      const filtered = instances.filter((instance) => {
        const status = instance.status;
        const statusMatch = filter === 'all'
          || (filter === 'running' && (status === 'running' || status === 'queued'))
          || (filter === 'awaiting' && status === 'awaiting_human')
          || (filter === 'completed' && status === 'completed')
          || (filter === 'failed' && (status === 'failed' || status === 'terminated'));
        if (!statusMatch) return false;
        if (needle === '') return true;
        return `${instance.templateName ?? ''} ${instance.templateId ?? ''} ${instance.instanceId ?? ''}`.toLowerCase().includes(needle);
      });
      const act = async (instance, action) => {
        if (action === 'terminate' && !window.confirm(tr('instances.confirmTerminate'))) return;
        setBusy(true);
        setError(undefined);
        try {
          await api(`${API}/action`, {
            method: 'POST',
            body: { action, instanceId: instance.instanceId, reason: tr('instances.terminateReason') },
          });
          void hub.refresh();
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const filters = [
        ['all', tr('instances.filterAll')],
        ['running', tr('instances.filterRunning')],
        ['awaiting', tr('instances.filterAwaiting')],
        ['completed', tr('instances.filterCompleted')],
        ['failed', tr('instances.filterFailed')],
      ];
      return h(Section, {
        title: tr('instances.title'),
        actions: [h(Btn, { key: 'r', disabled: busy, onClick: () => void hub.refresh() }, tr('common.refresh'))],
      }, [
        h(ErrorBox, { key: 'e', error }),
        h('div', { key: 'filters', style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
          filters.map(([id, label]) => h(Btn, { key: id, primary: filter === id, onClick: () => setFilter(id) }, label))),
        h('div', { key: 'search', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
          h('input', {
            key: 'q',
            value: query,
            onChange: (event) => setQuery(event.target.value),
            placeholder: tr('instances.search'),
            style: { ...S.input, maxWidth: '320px' },
          }),
          h('span', { key: 'c', style: { ...S.hint, margin: 0 } }, `${filtered.length} / ${instances.length}`),
        ]),
        instances.length === 0
          ? h('div', { key: 'empty', style: S.hint }, tr('instances.empty'))
          : filtered.length === 0
            ? h('div', { key: 'nomatch', style: S.hint }, tr('instances.noMatch'))
            : h(InstanceList, { key: 'list', instances: filtered, t, openInstance, onAction: act }),
      ]);
    }

    function InstanceDetail({ instanceId, t, onBack }) {
      const hubState = useHub();
      const [detail, setDetail] = React.useState(undefined);
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      const [comment, setComment] = React.useState('');
      const [snapshotView, setSnapshotView] = React.useState(undefined);
      const [tab, setTab] = React.useState('overview');
      const load = React.useCallback(async () => {
        try {
          const result = await api(`${API}/instance?id=${encodeURIComponent(instanceId)}`);
          setDetail(result);
          setError(undefined);
        } catch (failure) {
          setError(failure);
        }
      }, [instanceId]);
      React.useEffect(() => {
        void load();
      }, [load, hubState.data]);
      const act = async (body) => {
        setBusy(true);
        setError(undefined);
        try {
          await api(`${API}/action`, { method: 'POST', body: { instanceId, ...body } });
          await load();
          void hub.refresh();
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const instance = detail?.instance;
      const hitl = instance?.status === 'awaiting_human' ? instance.hitl : undefined;
      const artifacts = Object.entries(instance?.artifacts ?? {});
      const reviews = instance?.reviews ?? [];
      const logs = (detail?.journal ?? []).filter((entry) => entry.kind === 'log' || entry.kind === 'member-log').slice(-200).reverse();
      const snapshots = detail?.snapshots ?? [];
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
        h('div', { key: 'head', style: S.between }, [
          h('div', { key: 't', style: S.row }, [
            h(Btn, { key: 'back', onClick: onBack }, tr('common.back')),
            h('strong', { key: 'n', style: { fontSize: '16px' } }, instance?.templateName ?? instance?.templateId ?? ''),
            instance === undefined ? null : h(StatusChip, { key: 's', status: instance.status }),
          ]),
          h('div', { key: 'a', style: S.row }, [
            h(Btn, { key: 'r', onClick: () => void load() }, tr('common.refresh')),
            h(Btn, { key: 'term', danger: true, disabled: busy || instance === undefined || ['completed', 'failed', 'terminated'].includes(instance.status), onClick: () => void act({ action: 'terminate' }) }, tr('instances.terminate')),
            h(Btn, { key: 'arch', disabled: busy || instance?.teamId === undefined, onClick: () => void act({ action: 'archive-team' }) }, tr('instances.archive')),
          ]),
        ]),
        h(ErrorBox, { key: 'e', error }),
        instance === undefined ? h('div', { key: 'l', style: S.hint }, tr('common.loading')) : h('div', { key: 'body', style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
          h(Section, { key: 'sum', title: tr('instances.overview') }, [
            h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '8px', fontSize: '12px' } }, [
              info('实例', shortId(instance.instanceId)),
              info('模式', instance.mode === 'studio' ? 'Studio 名册' : '流水线模板'),
              info(tr('instances.currentNode'), instance.current?.nodeId ?? ''),
              info(tr('instances.iteration'), String(instance.iterations?.loop ?? instance.current?.round ?? '')),
              info(tr('instances.progress'), `${instance.nodeDone ?? 0}/${instance.nodeTotal ?? 0}`),
              info('队长会话', instance.captainSessionId ?? ''),
            ]),
            h('div', { key: 'goal', style: { fontSize: '12px', color: T.sub, whiteSpace: 'pre-wrap' } }, instance.goal),
            instance.errors?.length > 0 ? h('div', { key: 'err', style: { color: T.err, fontSize: '12px', whiteSpace: 'pre-wrap' } }, JSON.stringify(instance.errors, null, 2)) : null,
          ]),
          hitl === undefined ? null : h(Section, { key: 'hitl', title: tr('instances.hitl') }, [
            h('div', { key: 'p', style: { whiteSpace: 'pre-wrap', fontSize: '13px' } }, hitl.prompt),
            ...(hitl.reviewArtifacts ?? []).map((key) => h('details', { key }, [
              h('summary', { style: { cursor: 'pointer', fontSize: '12px', color: T.brand } }, key),
              h(Pre, { value: instance.artifacts?.[key]?.text ?? '（尚未产出）' }),
            ])),
            h(Field, { key: 'c', label: tr('instances.rejectComment') }, h(TextArea, { value: comment, onChange: setComment, rows: 2 })),
            h('div', { key: 'a', style: S.row }, [
              h(Btn, { key: 'ok', primary: true, disabled: busy, onClick: () => void act({ action: 'approve-hitl' }) }, tr('instances.approve')),
              h(Btn, { key: 'no', danger: true, disabled: busy || comment.trim() === '', onClick: () => void act({ action: 'reject-hitl', comment }) }, tr('instances.reject')),
            ]),
          ]),
          h('div', { key: 'tabs', style: S.tabs }, [
            ['overview', 'instances.overview'],
            ['artifacts', 'instances.artifacts'],
            ['reviews', 'instances.reviews'],
            ['logs', 'instances.logs'],
            ['snapshots', 'instances.snapshots'],
          ].map(([id, label]) => h('button', { key: id, type: 'button', style: tab === id ? S.tabActive : S.tab, onClick: () => setTab(id) }, tr(label)))),
          tab === 'overview' ? h(Section, { key: 'state', title: tr('instances.state') }, [h(Pre, { value: summarizeState(instance) })]) : null,
          tab === 'artifacts' ? h(Section, { key: 'art', title: tr('instances.artifacts') }, [
            artifacts.length === 0 ? h('div', { key: 'n', style: S.hint }, tr('instances.noArtifacts')) : artifacts.map(([key, artifact]) => h('details', { key }, [
              h('summary', { style: { cursor: 'pointer', fontSize: '12px', color: T.brand } }, `${key} · ${artifact.role ?? ''} · ${artifact.kind ?? ''}${artifact.round > 1 ? ` · 第 ${artifact.round} 轮` : ''}`),
              h(Pre, { value: artifact.text ?? artifact.json ?? '' }),
            ])),
          ]) : null,
          tab === 'reviews' ? h(Section, { key: 'rev', title: tr('instances.reviews') }, [
            reviews.length === 0 ? h('div', { key: 'n', style: S.hint }, tr('instances.noReviews')) : reviews.map((review, index) => h('details', { key: index }, [
              h('summary', { style: { cursor: 'pointer', fontSize: '12px', color: review.passed ? T.ok : T.err } }, `第 ${review.round} 轮 · ${review.passed ? '通过' : '未通过'} · ${(review.findings ?? []).length} 条 findings`),
              h(Pre, { value: { verdicts: review.verdicts, findings: review.findings } }),
            ])),
          ]) : null,
          tab === 'logs' ? h(Section, { key: 'log', title: tr('instances.logs') }, [
            logs.length === 0 ? h('div', { key: 'n', style: S.hint }, tr('common.none')) : h('div', { key: 'l', style: { display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '420px', overflow: 'auto' } }, logs.map((entry, index) => h('div', { key: index, style: { fontSize: '11px', color: entry.level === 'error' ? T.err : entry.level === 'warn' ? T.warn : T.sub, ...S.code } }, `[${fmtTime(entry.ts)}] ${entry.source ?? ''} ${entry.message ?? ''}`))),
          ]) : null,
          tab === 'snapshots' ? h(Section, { key: 'snap', title: tr('instances.snapshots') }, [
            snapshots.length === 0 ? h('div', { key: 'n', style: S.hint }, tr('instances.noSnapshots')) : h('div', { key: 'l', style: S.row }, snapshots.map((snapshot) => h(Btn, {
              key: snapshot.name,
              onClick: async () => {
                try {
                  const result = await api(`${API}/snapshot?id=${encodeURIComponent(instanceId)}&name=${encodeURIComponent(snapshot.name)}`);
                  setSnapshotView({ name: snapshot.name, value: result.snapshot });
                } catch (failure) {
                  setError(failure);
                }
              },
            }, snapshot.name))),
            snapshotView === undefined ? null : h('div', { key: 'v' }, [h('div', { key: 'n', style: S.hint }, snapshotView.name), h(Pre, { key: 'p', value: snapshotView.value })]),
          ]) : null,
        ]),
      ]);
    }
    function info(label, value) {
      return h('div', { key: label, style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
        h('span', { key: 'l', style: { fontSize: '11px', color: T.sub } }, label),
        h('span', { key: 'v', style: { ...S.code, fontSize: '12px', wordBreak: 'break-all' } }, String(value ?? '')),
      ]);
    }
    function summarizeState(instance) {
      return {
        instanceId: instance.instanceId,
        status: instance.status,
        current: instance.current,
        nodeDone: instance.nodeDone,
        nodeTotal: instance.nodeTotal,
        iterations: instance.iterations,
        hitlCounts: instance.hitlCounts,
        members: instance.members,
        artifacts: Object.fromEntries(Object.entries(instance.artifacts ?? {}).map(([key, value]) => [key, { role: value.role, kind: value.kind, round: value.round, text: String(value.text ?? '').slice(0, 200) }])),
        errors: instance.errors,
      };
    }

    function TemplatesPage({ data, t, onChanged }) {
      const templates = data?.templates ?? [];
      const [editing, setEditing] = React.useState(undefined);
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      const [query, setQuery] = React.useState('');
      if (editing !== undefined) {
        return h(TemplateEditor, {
          key: 'editor',
          template: editing,
          t,
          onCancel: () => setEditing(undefined),
          onSaved: () => {
            setEditing(undefined);
            onChanged?.();
          },
        });
      }
      const loadTemplate = async (id) => {
        setBusy(true);
        setError(undefined);
        try {
          const result = await api(`${API}/template?id=${encodeURIComponent(id)}`);
          setEditing(result.template);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const remove = async (id) => {
        if (!window.confirm(tr('common.confirmDelete'))) return;
        setBusy(true);
        try {
          await api(`${API}/template`, { method: 'POST', body: { action: 'delete', id } });
          onChanged?.();
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const duplicate = async (id) => {
        setBusy(true);
        try {
          const result = await api(`${API}/template`, { method: 'POST', body: { action: 'duplicate', id } });
          onChanged?.();
          setEditing(result.template);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const exportTemplate = async (id) => {
        try {
          const result = await api(`${API}/template?id=${encodeURIComponent(id)}`);
          downloadJson(`${id}.json`, result.template);
        } catch (failure) {
          setError(failure);
        }
      };
      const importFile = async (file) => {
        if (file === undefined) return;
        setBusy(true);
        setError(undefined);
        try {
          const parsed = JSON.parse(await file.text());
          const result = await api(`${API}/template`, { method: 'POST', body: { action: 'import', template: parsed } });
          onChanged?.();
          setEditing(result.template);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const needle = query.trim().toLowerCase();
      const filtered = needle === ''
        ? templates
        : templates.filter((template) => `${template.name ?? ''} ${template.id ?? ''} ${template.description ?? ''}`.toLowerCase().includes(needle));
      return h(Section, {
        title: tr('templates.title'),
        actions: [
          h(Btn, { key: 'new', primary: true, onClick: () => setEditing(newTemplate()) }, tr('templates.new')),
          h('label', { key: 'import', style: { ...S.btn, display: 'inline-flex', alignItems: 'center' } }, [
            tr('common.import'),
            h('input', { key: 'f', type: 'file', accept: 'application/json,.json', style: { display: 'none' }, onChange: (event) => void importFile(event.target.files?.[0]) }),
          ]),
        ],
      }, [
        h(ErrorBox, { key: 'e', error }),
        h('div', { key: 'search', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
          h('input', {
            key: 'q',
            value: query,
            onChange: (event) => setQuery(event.target.value),
            placeholder: tr('templates.search'),
            style: { ...S.input, maxWidth: '320px' },
          }),
          h('span', { key: 'count', style: { ...S.hint, margin: 0 } }, `${filtered.length} / ${templates.length}`),
        ]),
        templates.length === 0
          ? h('div', { key: 'empty', style: S.hint }, tr('templates.empty'))
          : filtered.length === 0
            ? h('div', { key: 'noresult', style: S.hint }, tr('templates.noResults'))
            : h('div', { key: 'list', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, filtered.map((template) => h('div', {
                key: template.id,
                role: 'button',
                tabIndex: 0,
                title: tr('templates.edit'),
                onClick: () => void loadTemplate(template.id),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    void loadTemplate(template.id);
                  }
                },
                style: {
                  ...S.card,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px',
                  cursor: 'pointer',
                },
              }, [
                h('div', { key: 'main', style: { minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' } }, [
                  h('div', { key: 'line', style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
                    h('strong', { key: 'n', style: { fontSize: '13px' } }, template.name),
                    h('span', { key: 'id', style: { ...S.chip, ...S.code, fontSize: '11px' } }, template.id),
                    h('span', { key: 'meta', style: { ...S.chip, fontSize: '11px' } }, `${template.roles} 角色 · ${template.nodes} 节点`),
                  ]),
                  template.description === undefined || template.description === ''
                    ? null
                    : h('div', { key: 'd', style: { ...S.hint, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, template.description),
                ]),
                h('div', { key: 'actions', style: { display: 'flex', alignItems: 'center', gap: '6px' }, onClick: (event) => event.stopPropagation() }, [
                  h(MenuButton, {
                    key: 'menu',
                    label: '⋯',
                    title: '模板操作',
                    disabled: busy,
                    items: [
                      { label: tr('templates.edit'), onSelect: () => void loadTemplate(template.id) },
                      { label: tr('common.duplicate'), onSelect: () => void duplicate(template.id) },
                      { label: tr('common.export'), onSelect: () => void exportTemplate(template.id) },
                      { separator: true },
                      { label: tr('common.delete'), danger: true, onSelect: () => void remove(template.id) },
                    ],
                  }),
                ]),
              ]))),
      ]);
    }

    function newTemplate() {
      return {
        schemaVersion: 1,
        id: `pipeline-${Date.now().toString(36)}`,
        name: '新流水线',
        version: 1,
        description: '',
        goal: { required: true, hint: '' },
        defaults: { maxNodeRuntimeMs: 3600000, maxHitlRejects: 5, maxRework: 3, maxHops: 400 },
        roles: [{ id: 'worker', name: '执行者', role: '成员', prompt: '', activation: 'always' }],
        startNodeId: 'start',
        nodes: [
          { id: 'start', type: 'agent', role: 'worker', instruction: '请描述本节点要完成的工作。', output: { key: 'out', mode: 'text' }, next: 'end' },
          { id: 'end', type: 'end', status: 'completed', summaryInstruction: '' },
        ],
      };
    }

    function defaultNodeFor(type, draft) {
      const role = draft.roles?.[0]?.id ?? '';
      const id = `node-${Date.now().toString(36)}`;
      if (type === 'parallel') {
        return { id, type: 'parallel', branches: [{ role, instruction: '', output: { key: `out-${id}`, mode: 'text' } }], next: 'end' };
      }
      if (type === 'hitl') {
        return { id, type: 'hitl', prompt: '', reviewArtifacts: [], approveTo: 'end', rejectTo: 'end' };
      }
      if (type === 'condition') {
        return { id, type: 'condition', when: { path: '', op: 'eq', value: true }, then: 'end', else: 'end' };
      }
      if (type === 'loop') {
        return {
          id,
          type: 'loop',
          maxIterations: 2,
          body: [{ id: `rev-${id}`, type: 'review', reviewers: role === '' ? [] : [role], instruction: '' }],
          repair: { roles: role === '' ? [] : [role], instruction: '' },
          onPass: 'end',
          onExhausted: 'end',
        };
      }
      if (type === 'end') {
        return { id, type: 'end', status: 'completed', summaryInstruction: '' };
      }
      return { id, type: 'agent', role, instruction: '', output: { key: `out-${id}`, mode: 'text' }, next: 'end' };
    }

    function TemplateEditor({ template, t, onCancel, onSaved }) {
      const [draft, setDraft] = React.useState(() => clone(template));
      const [tab, setTab] = React.useState('basic');
      const [jsonText, setJsonText] = React.useState(() => JSON.stringify(template, null, 2));
      const [error, setError] = React.useState(undefined);
      const [busy, setBusy] = React.useState(false);
      const [dirty, setDirty] = React.useState(false);
      const [expandedRole, setExpandedRole] = React.useState(-1);
      const [expandedNode, setExpandedNode] = React.useState(-1);
      const update = (mutate) => {
        const next = clone(draft);
        mutate(next);
        setDraft(next);
        setDirty(true);
      };
      const save = async () => {
        setBusy(true);
        setError(undefined);
        try {
          const result = await api(`${API}/template`, { method: 'POST', body: { action: 'save', template: draft } });
          setDirty(false);
          onSaved?.(result.template);
        } catch (failure) {
          setError(failure);
        } finally {
          setBusy(false);
        }
      };
      const applyJson = () => {
        try {
          const parsed = JSON.parse(jsonText);
          setDraft(parsed);
          setTab('basic');
          setDirty(true);
          setError(undefined);
        } catch (failure) {
          setError(failure);
        }
      };
      const formatJson = () => {
        try {
          setJsonText(JSON.stringify(JSON.parse(jsonText), null, 2));
          setError(undefined);
        } catch (failure) {
          setError(failure);
        }
      };
      const requestCancel = () => {
        if (dirty && !window.confirm(tr('templates.discard'))) return;
        onCancel?.();
      };
      const addRole = () => {
        const index = (draft.roles ?? []).length;
        update((next) => {
          next.roles.push({ id: `role-${Date.now().toString(36)}`, name: '新角色', role: '成员', prompt: '', activation: 'always' });
        });
        setExpandedRole(index);
      };
      const removeRole = (index) => {
        if (!window.confirm(tr('common.confirmDelete'))) return;
        update((next) => { next.roles.splice(index, 1); });
        setExpandedRole(-1);
      };
      const addNode = (type) => {
        const index = (draft.nodes ?? []).length;
        update((next) => { next.nodes.push(defaultNodeFor(type, next)); });
        setExpandedNode(index);
      };
      const removeNode = (index) => {
        if (!window.confirm(tr('common.confirmDelete'))) return;
        update((next) => { next.nodes.splice(index, 1); });
        setExpandedNode(-1);
      };
      const tabs = [
        ['basic', tr('templates.tabBasic')],
        ['roles', tr('templates.tabRoles')],
        ['nodes', tr('templates.tabNodes')],
        ['json', tr('templates.tabJson')],
      ];
      const roleOptions = (draft.roles ?? []).map((role) => ({ value: role.id, label: `${role.name} (${role.id})` }));
      const nodeOptions = (draft.nodes ?? []).map((node) => ({ value: node.id, label: node.id }));
      return h(Section, {
        title: `${tr('templates.edit')} · ${draft.name ?? draft.id}`,
        actions: [
          dirty ? h('span', { key: 'dirty', style: { ...S.chip, color: T.warn, borderColor: T.warn } }, tr('templates.unsaved')) : null,
          h(Btn, { key: 'cancel', onClick: requestCancel }, tr('templates.back')),
          h(Btn, { key: 'export', onClick: () => downloadJson(`${draft.id}.json`, draft) }, tr('common.export')),
          h(Btn, { key: 'save', primary: true, disabled: busy, onClick: () => void save() }, tr('common.save')),
        ],
      }, [
        h(ErrorBox, { key: 'e', error }),
        h('div', { key: 'tabs', style: { ...S.row, gap: '4px', borderBottom: `1px solid ${T.border}`, paddingBottom: '4px' } },
          tabs.map(([id, label]) => h(Btn, {
            key: id,
            primary: tab === id,
            onClick: () => {
              if (id === 'json') setJsonText(JSON.stringify(draft, null, 2));
              setTab(id);
            },
          }, label))),
        tab === 'basic' ? h('div', { key: 'basic', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '8px' } }, [
          h(Field, { key: 'id', label: tr('templates.id') }, h(TextInput, { value: draft.id, onChange: (value) => update((next) => { next.id = value; }) })),
          h(Field, { key: 'name', label: tr('templates.name') }, h(TextInput, { value: draft.name, onChange: (value) => update((next) => { next.name = value; }) })),
          h(Field, { key: 'start', label: tr('templates.startNode') }, h(Select, {
            value: draft.startNodeId ?? '',
            onChange: (value) => update((next) => { next.startNodeId = value; }),
            options: nodeOptions,
            placeholder: tr('templates.startNode'),
          })),
          h(Field, { key: 'goal', label: tr('templates.goalHint') }, h(TextInput, { value: draft.goal?.hint ?? '', onChange: (value) => update((next) => { next.goal = { ...next.goal, hint: value }; }) })),
          h(Field, { key: 'desc', label: tr('templates.description'), style: { gridColumn: '1 / -1' } }, h(TextArea, { value: draft.description ?? '', onChange: (value) => update((next) => { next.description = value; }) })),
        ]) : null,
        tab === 'roles' ? h('div', { key: 'roles', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
          h('div', { key: 'head', style: S.between }, [
            h('span', { key: 'c', style: S.hint }, `${(draft.roles ?? []).length} 个角色`),
            h(Btn, { key: 'add', onClick: addRole }, tr('templates.addRole')),
          ]),
          ...(draft.roles ?? []).map((role, index) => {
            const expanded = expandedRole === index;
            return h('div', { key: `role-${index}`, style: { ...S.card, padding: '10px', background: T.bg2 } }, [
              h('div', {
                key: 'head',
                style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'pointer' },
                onClick: () => setExpandedRole(expanded ? -1 : index),
              }, [
                h('div', { key: 'names', style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 } }, [
                  h('strong', { key: 'n', style: { fontSize: '13px' } }, role.name || role.id || '(未命名)'),
                  h('span', { key: 'i', style: { ...S.chip, ...S.code, fontSize: '11px' } }, role.id),
                  h('span', { key: 'a', style: { ...S.chip, fontSize: '11px' } }, role.activation ?? 'always'),
                ]),
                h('div', { key: 'acts', style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
                  h('span', { key: 't', style: S.hint }, expanded ? tr('templates.collapse') : tr('templates.expand')),
                  h(Btn, {
                    key: 'x',
                    danger: true,
                    onClick: (event) => {
                      event.stopPropagation();
                      removeRole(index);
                    },
                  }, tr('templates.remove')),
                ]),
              ]),
              expanded ? h('div', { key: 'body', style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' } }, [
                h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: '6px' } }, [
                  h(Field, { key: 'id', label: tr('templates.roleId') }, h(TextInput, { value: role.id, onChange: (value) => update((next) => { next.roles[index].id = value; }) })),
                  h(Field, { key: 'name', label: tr('templates.roleName') }, h(TextInput, { value: role.name, onChange: (value) => update((next) => { next.roles[index].name = value; }) })),
                  h(Field, { key: 'role', label: tr('templates.roleRole') }, h(TextInput, { value: role.role, onChange: (value) => update((next) => { next.roles[index].role = value; }) })),
                  h(Field, { key: 'act', label: tr('templates.activation') }, h(Select, {
                    value: role.activation ?? 'always',
                    onChange: (value) => update((next) => { next.roles[index].activation = value; }),
                    options: [{ value: 'always', label: tr('templates.always') }, { value: 'conditional', label: tr('templates.conditional') }, { value: 'on-demand', label: 'on-demand' }],
                  })),
                  h(Field, { key: 'provider', label: tr('templates.provider') }, h(TextInput, { value: role.provider ?? '', onChange: (value) => update((next) => { next.roles[index].provider = value; }) })),
                  h(Field, { key: 'model', label: tr('templates.model') }, h(TextInput, { value: role.model ?? '', onChange: (value) => update((next) => { next.roles[index].model = value; }) })),
                  h(Field, { key: 'tools', label: tr('templates.toolAllow') }, h(TextInput, {
                    value: (role.toolPolicy?.allow ?? []).join(','),
                    onChange: (value) => update((next) => {
                      const tools = value.split(',').map((item) => item.trim()).filter(Boolean);
                      if (tools.length === 0) delete next.roles[index].toolPolicy;
                      else next.roles[index].toolPolicy = { allow: tools };
                    }),
                  })),
                ]),
                h(Field, { key: 'prompt', label: tr('templates.rolePrompt') }, h(TextArea, { value: role.prompt ?? '', onChange: (value) => update((next) => { next.roles[index].prompt = value; }), rows: 3 })),
                role.activation === 'conditional' ? h('div', { key: 'cond', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: '6px' } }, [
                  h(Field, { key: 'p', label: tr('templates.conditionPath') }, h(TextInput, { value: role.condition?.path ?? '', onChange: (value) => update((next) => { next.roles[index].condition = { ...(next.roles[index].condition ?? { op: 'eq' }), path: value }; }) })),
                  h(Field, { key: 'o', label: tr('templates.conditionOp') }, h(Select, {
                    value: role.condition?.op ?? 'eq',
                    onChange: (value) => update((next) => { next.roles[index].condition = { ...(next.roles[index].condition ?? { path: '' }), op: value }; }),
                    options: ['eq', 'neq', 'exists', 'contains', 'gt', 'lt', 'truthy'].map((op) => ({ value: op, label: op })),
                  })),
                  h(Field, { key: 'v', label: tr('templates.conditionValue') }, h(TextInput, { value: JSON.stringify(role.condition?.value ?? null), onChange: (value) => { try { const parsed = JSON.parse(value); update((next) => { next.roles[index].condition = { ...(next.roles[index].condition ?? { path: '', op: 'eq' }), value: parsed }; }); } catch { /* keep typing */ } } })),
                ]) : null,
              ]) : null,
            ]);
          }),
        ]) : null,
        tab === 'nodes' ? h('div', { key: 'nodes', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
          h('div', { key: 'head', style: S.between }, [
            h('span', { key: 'c', style: S.hint }, `${(draft.nodes ?? []).length} 个节点`),
            h(MenuButton, {
              key: 'add',
              label: tr('templates.addNode'),
              items: ['agent', 'parallel', 'hitl', 'condition', 'loop', 'end'].map((type) => ({
                label: type,
                onSelect: () => addNode(type),
              })),
            }),
          ]),
          ...(draft.nodes ?? []).map((node, index) => h(NodeEditor, {
            key: `${node.id}-${index}`,
            node,
            roles: draft.roles ?? [],
            nodeIds: (draft.nodes ?? []).map((entry) => entry.id),
            t,
            roleOptions,
            expanded: expandedNode === index,
            onToggle: () => setExpandedNode(expandedNode === index ? -1 : index),
            onChange: (mutate) => update((next) => mutate(next.nodes[index], next)),
            onRemove: () => removeNode(index),
          })),
        ]) : null,
        tab === 'json' ? h('div', { key: 'json', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
          h('div', { key: 'hint', style: S.hint }, tr('templates.jsonHint')),
          h('textarea', { key: 'text', value: jsonText, onChange: (event) => setJsonText(event.target.value), style: { ...S.textarea, minHeight: '480px', fontFamily: 'ui-monospace, Consolas, monospace' } }),
          h('div', { key: 'a', style: S.row }, [
            h(Btn, { key: 'format', onClick: formatJson }, tr('templates.formatJson')),
            h(Btn, { key: 'apply', primary: true, onClick: applyJson }, tr('templates.applyJson')),
          ]),
        ]) : null,
      ]);
    }

    function NodeEditor({ node, roles, nodeIds, t, roleOptions: providedRoleOptions, expanded, onToggle, onChange, onRemove }) {
      const roleOptions = providedRoleOptions ?? roles.map((role) => ({ value: role.id, label: `${role.name} (${role.id})` }));
      const targetOptions = nodeIds.map((id) => ({ value: id, label: id }));
      const set = (field, value) => onChange((target) => { target[field] = value; });
      const summary = node.type === 'agent'
        ? `${node.role ?? '—'} → ${node.next ?? '—'}`
        : node.type === 'hitl'
          ? `${node.approveTo ?? '—'} / ${node.rejectTo ?? '—'}`
          : node.type === 'condition'
            ? `${node.then ?? '—'} / ${node.else ?? '—'}`
            : node.type === 'loop'
              ? `${node.onPass ?? '—'} / ${node.onExhausted ?? '—'}`
              : node.type === 'parallel'
                ? `${(node.branches ?? []).length} branches`
                : node.status ?? 'completed';
      return h('div', { style: { ...S.card, padding: '10px', background: T.bg2 } }, [
        h('div', {
          key: 'head',
          style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'pointer' },
          onClick: onToggle,
        }, [
          h('div', { key: 'names', style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 } }, [
            h('span', { key: 'type', style: { ...S.chip, fontSize: '11px', color: T.brand, borderColor: T.brand } }, node.type),
            h('strong', { key: 'id', style: { ...S.code, fontSize: '12px' } }, node.id || '(no id)'),
            h('span', { key: 'sum', style: { ...S.hint, margin: 0 } }, summary),
          ]),
          h('div', { key: 'acts', style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
            h('span', { key: 't', style: S.hint }, expanded ? tr('templates.collapse') : tr('templates.expand')),
            h(Btn, {
              key: 'x',
              danger: true,
              onClick: (event) => {
                event.stopPropagation();
                onRemove();
              },
            }, tr('templates.remove')),
          ]),
        ]),
        expanded ? h('div', { key: 'body', style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' } }, [
          h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '6px' } }, [
            h(Field, { key: 'id', label: tr('templates.nodeId') }, h(TextInput, { value: node.id, onChange: (value) => set('id', value) })),
            h(Field, { key: 'type', label: tr('templates.nodeType') }, h(Select, {
              value: node.type,
              onChange: (value) => onChange((target) => {
                target.type = value;
                if (value === 'agent') { target.role = roles[0]?.id ?? ''; target.instruction = target.instruction ?? ''; target.output = target.output ?? { key: `out-${node.id}`, mode: 'text' }; target.next = target.next ?? 'end'; }
                if (value === 'hitl') { target.prompt = target.prompt ?? ''; target.approveTo = target.approveTo ?? 'end'; target.rejectTo = target.rejectTo ?? 'end'; target.reviewArtifacts = target.reviewArtifacts ?? []; }
                if (value === 'condition') { target.when = target.when ?? { path: '', op: 'eq', value: true }; target.then = target.then ?? 'end'; target.else = target.else ?? 'end'; }
                if (value === 'loop') { target.maxIterations = target.maxIterations ?? 5; target.body = target.body ?? []; target.repair = target.repair ?? { roles: [], instruction: '' }; target.onPass = target.onPass ?? 'end'; target.onExhausted = target.onExhausted ?? 'end'; }
                if (value === 'end') { target.status = target.status ?? 'completed'; target.summaryInstruction = target.summaryInstruction ?? ''; }
                if (value === 'parallel') { target.branches = target.branches ?? []; target.next = target.next ?? 'end'; }
              }),
              options: ['agent', 'parallel', 'hitl', 'condition', 'loop', 'end'].map((type) => ({ value: type, label: type })),
            })),
            node.type === 'agent' ? h(Field, { key: 'role', label: 'role' }, h(Select, { value: node.role, onChange: (value) => set('role', value), options: roleOptions })) : null,
            node.type === 'agent' ? h(Field, { key: 'key', label: tr('templates.outputKey') }, h(TextInput, { value: node.output?.key ?? '', onChange: (value) => onChange((target) => { target.output = { ...(target.output ?? { mode: 'text' }), key: value }; }) })) : null,
            node.type === 'agent' ? h(Field, { key: 'mode', label: tr('templates.outputMode') }, h(Select, { value: node.output?.mode ?? 'text', onChange: (value) => onChange((target) => { target.output = { ...(target.output ?? { key: '' }), mode: value }; }), options: [{ value: 'text', label: 'text' }, { value: 'json', label: 'json' }] })) : null,
            node.type === 'agent' ? h(Field, { key: 'next', label: tr('templates.next') }, h(Select, { value: node.next, onChange: (value) => set('next', value), options: targetOptions })) : null,
            node.type === 'hitl' ? h(Field, { key: 'approve', label: tr('templates.approveTo') }, h(Select, { value: node.approveTo, onChange: (value) => set('approveTo', value), options: targetOptions })) : null,
            node.type === 'hitl' ? h(Field, { key: 'reject', label: tr('templates.rejectTo') }, h(Select, { value: node.rejectTo, onChange: (value) => set('rejectTo', value), options: targetOptions })) : null,
            node.type === 'condition' ? h(Field, { key: 'then', label: tr('templates.then') }, h(Select, { value: node.then, onChange: (value) => set('then', value), options: targetOptions })) : null,
            node.type === 'condition' ? h(Field, { key: 'else', label: tr('templates.else') }, h(Select, { value: node.else, onChange: (value) => set('else', value), options: targetOptions })) : null,
            node.type === 'loop' ? h(Field, { key: 'max', label: tr('templates.maxIterations') }, h(TextInput, { value: String(node.maxIterations ?? 5), onChange: (value) => set('maxIterations', Number(value) || 1) })) : null,
            node.type === 'loop' ? h(Field, { key: 'pass', label: tr('templates.onPass') }, h(Select, { value: node.onPass, onChange: (value) => set('onPass', value), options: targetOptions })) : null,
            node.type === 'loop' ? h(Field, { key: 'exhaust', label: tr('templates.onExhausted') }, h(Select, { value: node.onExhausted, onChange: (value) => set('onExhausted', value), options: targetOptions })) : null,
            node.type === 'end' ? h(Field, { key: 'status', label: tr('templates.endStatus') }, h(Select, { value: node.status ?? 'completed', onChange: (value) => set('status', value), options: [{ value: 'completed', label: 'completed' }, { value: 'failed', label: 'failed' }] })) : null,
          ]),
          node.type === 'agent' ? h(Field, { key: 'ins', label: tr('templates.instruction') }, h(TextArea, { value: node.instruction ?? '', onChange: (value) => set('instruction', value), rows: 3 })) : null,
          node.type === 'hitl' ? h(Field, { key: 'prompt', label: tr('instances.hitlPrompt') }, h(TextArea, { value: node.prompt ?? '', onChange: (value) => set('prompt', value), rows: 2 })) : null,
          node.type === 'hitl' ? h(Field, { key: 'arts', label: tr('templates.reviewArtifacts') }, h(TextInput, { value: (node.reviewArtifacts ?? []).join(','), onChange: (value) => set('reviewArtifacts', value.split(',').map((item) => item.trim()).filter(Boolean)) })) : null,
          node.type === 'condition' ? h('div', { key: 'cond', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '6px' } }, [
            h(Field, { key: 'p', label: tr('templates.conditionPath') }, h(TextInput, { value: node.when?.path ?? '', onChange: (value) => onChange((target) => { target.when = { ...(target.when ?? { op: 'eq' }), path: value }; }) })),
            h(Field, { key: 'o', label: tr('templates.conditionOp') }, h(Select, { value: node.when?.op ?? 'eq', onChange: (value) => onChange((target) => { target.when = { ...(target.when ?? { path: '' }), op: value }; }), options: ['eq', 'neq', 'exists', 'contains', 'gt', 'lt', 'truthy'].map((op) => ({ value: op, label: op })) })),
            h(Field, { key: 'v', label: tr('templates.conditionValue') }, h(TextInput, { value: JSON.stringify(node.when?.value ?? null), onChange: (value) => { try { const parsed = JSON.parse(value); onChange((target) => { target.when = { ...(target.when ?? { path: '', op: 'eq' }), value: parsed }; }); } catch { /* keep typing */ } } })),
          ]) : null,
          node.type === 'loop' ? h(Field, { key: 'repair', label: tr('templates.repairRoles') }, h(TextInput, { value: (node.repair?.roles ?? []).join(','), onChange: (value) => onChange((target) => { target.repair = { ...(target.repair ?? { instruction: '' }), roles: value.split(',').map((item) => item.trim()).filter(Boolean) }; }) })) : null,
          node.type === 'loop' ? h(Field, { key: 'repairInstr', label: tr('templates.repairInstruction') }, h(TextArea, { value: node.repair?.instruction ?? '', onChange: (value) => onChange((target) => { target.repair = { ...(target.repair ?? { roles: [] }), instruction: value }; }), rows: 2 })) : null,
          node.type === 'loop' ? h('div', { key: 'hint', style: S.hint }, tr('templates.loopBodyHint')) : null,
          node.type === 'end' ? h(Field, { key: 'summary', label: tr('templates.summary') }, h(TextArea, { value: node.summaryInstruction ?? '', onChange: (value) => set('summaryInstruction', value), rows: 2 })) : null,
          node.type === 'parallel' ? h('div', { key: 'hint', style: S.hint }, '并行分支请用 JSON 高级编辑（branches 数组）。') : null,
        ]) : null,
      ]);
    }


    function downloadJson(name, value) {
      try {
        const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 2_000);
      } catch {
        // ignore
      }
    }
    function clone(value) {
      return JSON.parse(JSON.stringify(value));
    }

    function StudioPage({ data, t, onStarted }) {
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
        h(Section, { key: 'hint', title: tr('studio.title') }, [h('div', { key: 'p', style: S.hint }, tr('studio.hint'))]),
        h(StartStudio, { key: 'start', data, t, onStarted }),
      ]);
    }

    function EventsPage({ snapshot, t }) {
      const events = snapshot.events.length > 0 ? snapshot.events : (snapshot.data?.events ?? []);
      return h(Section, { title: tr('events.title'), actions: [h(Btn, { key: 'r', onClick: () => void hub.refresh() }, tr('common.refresh'))] }, [
        events.length === 0 ? h('div', { key: 'n', style: S.hint }, tr('events.empty')) : h('div', { key: 'l', style: { display: 'flex', flexDirection: 'column', gap: '3px', maxHeight: '560px', overflow: 'auto' } }, events.slice(-200).reverse().map((event, index) => h('div', { key: `${event.seq}-${index}`, style: { fontSize: '11px', ...S.code, color: event.type === 'taskError' ? T.err : event.type === 'hitlWaiting' ? T.warn : T.sub } }, `[${fmtTime(event.ts)}] ${event.type} · ${shortId(event.instanceId)} · ${JSON.stringify(event.payload ?? {}).slice(0, 240)}`))),
      ]);
    }

    function cardPayload(task) {
      return task?.integrations?.[HUB_EXTENSION_ID];
    }
    function CardDecoration({ task, t }) {
      const payload = cardPayload(task);
      if (payload === undefined || payload === null) return null;
      const progress = payload.progress ?? { done: 0, total: 0 };
      const color = payload.phase === 'awaiting_human' ? T.warn : payload.phase === 'failed' || payload.phase === 'terminated' ? T.err : payload.phase === 'completed' ? T.ok : T.brand;
      return h('span', { style: { ...S.chip, color, borderColor: color } }, payload.phase === 'awaiting_human' ? tr('board.awaiting') : `${progress.done}/${progress.total}`);
    }
    function CardDetail({ task, dispatch, t }) {
      const payload = cardPayload(task);
      const [comment, setComment] = React.useState('');
      const [error, setError] = React.useState(undefined);
      if (payload === undefined || payload === null) return null;
      const progress = payload.progress ?? { done: 0, total: 0 };
      const invoke = async (action) => {
        if (typeof dispatch !== 'function') return;
        setError(undefined);
        try {
          await dispatch({
            extensionId: HUB_EXTENSION_ID,
            action,
            taskId: task.id,
            payload: { instanceId: payload.instanceId, comment },
          });
          void hub.refresh();
        } catch (failure) {
          setError(failure);
        }
      };
      return h('div', { style: { ...S.card, marginTop: '8px' } }, [
        h('div', { key: 'head', style: S.between }, [
          h('strong', { key: 't', style: { fontSize: '13px' } }, tr('panel.title')),
          h(Btn, { key: 'open', onClick: () => openInstance(payload.instanceId) }, tr('board.openHub')),
        ]),
        h('div', { key: 'meta', style: { fontSize: '12px', color: T.sub } }, `${payload.templateName ?? payload.templateId ?? ''} · ${payload.phase ?? ''} · ${progress.done}/${progress.total}`),
        payload.phase === 'awaiting_human'
          ? h('div', { key: 'hitl', style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, [
              h('div', { key: 'p', style: { fontSize: '12px', whiteSpace: 'pre-wrap' } }, payload.hitl?.prompt ?? tr('board.awaiting')),
              h('input', { key: 'c', value: comment, placeholder: tr('board.comment'), onChange: (event) => setComment(event.target.value), style: S.input }),
              h('div', { key: 'a', style: S.row }, [
                h(Btn, { key: 'ok', primary: true, onClick: () => void invoke('approve-hitl') }, tr('board.approve')),
                h(Btn, { key: 'no', danger: true, disabled: comment.trim() === '', onClick: () => void invoke('reject-hitl') }, tr('board.reject')),
              ]),
            ])
          : null,
        h(ErrorBox, { key: 'e', error }),
      ]);
    }
    function HitlBadge({ t }) {
      const snapshot = useHub();
      const pending = snapshot.data?.instances?.filter((instance) => instance.status === 'awaiting_human') ?? [];
      if (pending.length === 0) return null;
      return h('button', {
        type: 'button',
        onClick: () => openInstance(pending[0].instanceId),
        style: {
          position: 'absolute', top: '64px', right: '18px', zIndex: 20, pointerEvents: 'auto',
          ...S.btn, borderColor: T.warn, color: T.warn, background: T.bg, boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
        },
      }, tr('badge.pending', { count: pending.length }));
    }
    function draftTextOf(input) {
      if (input === undefined || input === null) return '';
      if (typeof input.draft === 'string') return input.draft;
      if (typeof input.draft?.text === 'string') return input.draft.text;
      if (typeof input.text === 'string') return input.text;
      return '';
    }
    function ComposerLaunchControl(props) {
      const { sessionId, useInput, useSession } = props;
      const snapshot = useHub();
      const t = props.t ?? boundT;
      const [templateId, setTemplateId] = React.useState('');
      const [lastError, setLastError] = React.useState(undefined);
      const [open, setOpen] = React.useState(false);
      const [menuPos, setMenuPos] = React.useState(undefined);
      const pillRef = React.useRef(null);
      const menuRef = React.useRef(null);
      const lastInputRef = React.useRef({ busy: false, draft: '' });
      React.useEffect(() => {
        if (!open) return undefined;
        const close = () => setOpen(false);
        const onPointer = (event) => {
          if (pillRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
          close();
        };
        const onKey = (event) => {
          if (event.key === 'Escape') close();
        };
        document.addEventListener('mousedown', onPointer, true);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', close);
        return () => {
          document.removeEventListener('mousedown', onPointer, true);
          document.removeEventListener('keydown', onKey);
          window.removeEventListener('resize', close);
        };
      }, [open]);
      const inputState = typeof useInput === 'function' ? useInput((state) => state) : undefined;
      const sessionTitle = typeof useSession === 'function' ? useSession((state) => state?.title ?? '') : '';
      React.useEffect(() => {
        const phase = inputState?.phase ?? 'plain';
        const busyPhase = phase === 'adjudicating' || phase === 'submitting' || phase === 'claimed';
        const currentDraft = draftTextOf(inputState).trim();
        const previous = lastInputRef.current;
        const sentGoal = previous.draft !== '' ? previous.draft : currentDraft;
        if (!previous.busy && busyPhase && templateId !== '' && sentGoal !== '' && !sentGoal.startsWith('/')) {
          void start(sentGoal);
        }
        lastInputRef.current = {
          busy: busyPhase,
          draft: currentDraft !== '' ? currentDraft : (busyPhase ? previous.draft : ''),
        };
      }, [inputState, templateId, sessionId]);
      const data = snapshot.data;
      const templates = data?.templates ?? [];
      const capabilities = data?.capabilities;
      const ready = capabilities?.teams === true && capabilities?.sessionController === true;
      const captain = (typeof sessionId === 'string' && sessionId !== ''
        && ((data?.instances ?? []).some((instance) => instance.captainSessionId === sessionId)
          || (data?.captainSessionIds ?? []).includes(sessionId)))
        || (typeof sessionTitle === 'string' && sessionTitle.startsWith('协同枢纽 ·'));
      if (captain) return null;
      if (typeof sessionId !== 'string' || sessionId === '') return null;
      const selected = templates.some((template) => template.id === templateId);
      const selectedTemplate = templates.find((template) => template.id === templateId);
      const noTemplates = data !== undefined && templates.length === 0;
      const openMenu = () => {
        const rect = pillRef.current?.getBoundingClientRect();
        if (rect !== undefined) {
          const viewportWidth = typeof window === 'undefined' ? 1280 : window.innerWidth;
          const viewportHeight = typeof window === 'undefined' ? 800 : window.innerHeight;
          setMenuPos({
            left: Math.max(8, Math.min(rect.left, viewportWidth - 288)),
            bottom: viewportHeight - rect.top + 6,
          });
        }
        setOpen(true);
      };
      const choose = (value) => {
        setTemplateId(value);
        setOpen(false);
        setLastError(undefined);
      };
      async function start(goal) {
        if (typeof templateId !== 'string' || templateId === '' || typeof goal !== 'string' || goal === '') return;
        setLastError(undefined);
        try {
          await api(`${API}/instance`, {
            method: 'POST',
            body: { mode: 'template', templateId, goal, sessionId },
          });
          void hub.refresh();
        } catch (failure) {
          setLastError(failure);
          console.warn('[collab-hub] launch failed', failure);
        }
      }
      const selectTitle = noTemplates ? t('launch.noTemplates') : !ready ? t('launch.notReady') : t('launch.selectTitle');
      const pillStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        height: '24px',
        maxWidth: '190px',
        padding: '0 4px',
        border: 'none',
        borderRadius: '6px',
        background: open ? T.bg2 : 'transparent',
        color: T.sub,
        fontSize: '12px',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      };
      const rowStyle = (active) => ({
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        width: '100%',
        padding: '6px 8px',
        border: 'none',
        borderRadius: '5px',
        background: active ? T.bg2 : 'transparent',
        color: active ? T.brand : T.text,
        fontSize: '12px',
        textAlign: 'left',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      });
      const menuStyle = {
        position: 'fixed',
        left: menuPos?.left ?? 8,
        bottom: menuPos?.bottom ?? 8,
        zIndex: 1000,
        minWidth: '200px',
        maxWidth: '300px',
        padding: '4px',
        background: T.bg,
        border: `1px solid ${T.border}`,
        borderRadius: '8px',
        boxShadow: '0 10px 28px rgba(0,0,0,0.2)',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
      };
      const menuHint = noTemplates ? t('launch.noTemplates') : !ready ? t('launch.notReady') : undefined;
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', whiteSpace: 'nowrap' } }, [
        h('button', {
          key: 'pill',
          ref: pillRef,
          type: 'button',
          title: lastError !== undefined ? messageOf(lastError) : selectTitle,
          onClick: () => {
            if (open) {
              setOpen(false);
              return;
            }
            openMenu();
          },
          style: pillStyle,
        }, [
          h(HubIcon, { key: 'icon', size: 14, active: selected }),
          h('span', {
            key: 'text',
            style: { overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '150px' },
          }, selected ? (selectedTemplate?.name ?? t('launch.none')) : t('launch.none')),
          h('span', { key: 'chev', style: { fontSize: '9px', opacity: 0.7, lineHeight: 1 } }, '▼'),
        ]),
        open ? h('div', { key: 'menu', ref: menuRef, style: menuStyle }, [
          h('button', {
            key: 'none',
            type: 'button',
            title: t('launch.none'),
            onClick: () => choose(''),
            style: rowStyle(templateId === ''),
          }, [
            h('span', { key: 'check', style: { width: '12px', color: T.brand } }, templateId === '' ? '✓' : ''),
            h('span', { key: 'label', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('launch.none')),
          ]),
          ...templates.map((template) => h('button', {
            key: template.id,
            type: 'button',
            title: template.name,
            onClick: () => choose(template.id),
            style: rowStyle(templateId === template.id),
          }, [
            h('span', { key: 'check', style: { width: '12px', color: T.brand } }, templateId === template.id ? '✓' : ''),
            h('span', { key: 'label', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, template.name),
          ])),
          menuHint === undefined ? null : h('div', {
            key: 'hint',
            style: { padding: '6px 8px', borderTop: `1px solid ${T.border}`, color: T.sub, fontSize: '11px', whiteSpace: 'normal' },
          }, menuHint),
        ]) : null,
      ]);
    }

    function HubIcon({ size = 18, active = false }) {
      const color = active ? T.brand : T.sub;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color,
        strokeWidth: 1.8, strokeLinecap: 'round', 'aria-hidden': true, style: { display: 'block' },
      }, [
        h('path', { key: 'top', d: 'M6 8c0-2 1.6-3.5 3.5-3.5h5C16.4 4.5 18 6 18 8' }),
        h('path', { key: 'bottom', d: 'M6 16c0 2 1.6 3.5 3.5 3.5h5c1.9 0 3.5-1.5 3.5-3.5' }),
        h('path', { key: 'v', d: 'M12 6v12' }),
        h('path', { key: 'h', d: 'M6 12h12' }),
        h('circle', { key: 'c', cx: 12, cy: 12, r: 2.4, fill: color, stroke: 'none' }),
        h('circle', { key: 'l', cx: 6, cy: 12, r: 1.6, fill: color, stroke: 'none' }),
        h('circle', { key: 'r', cx: 18, cy: 12, r: 1.6, fill: color, stroke: 'none' }),
      ]);
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        boundT = ctx.locale.bind('collabHub');
        ctx.effect(() => ctx.locale.register('collabHub', { zh: ZH, en: EN }), 'collab-hub: dictionaries');
        ctx.inject(['layout'], (layoutCtx) => {
          selectPanel = (panelId) => layoutCtx.layout.selectPanel(panelId);
          return () => { selectPanel = undefined; };
        });
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'collab-hub', locale: 'collabHub' }, HubApp));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'collab-hub', order: 25, locale: 'collabHub',
          label: () => boundT('panel.title'),
        }, HubIcon));
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right', id: 'collab-hub-launch', order: 10, locale: 'collabHub',
        }, ComposerLaunchControl));
        ctx.slots.inject('task-board.card.decoration', () => ctx.slots.register({ name: 'task-board.card.decoration', id: 'collab-hub', order: 10, locale: 'collabHub' }, CardDecoration));
        ctx.slots.inject('task-board.detail.section', () => ctx.slots.register({ name: 'task-board.detail.section', id: 'collab-hub', order: 10, locale: 'collabHub' }, CardDetail));
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'collab-hub-badge', order: 70, locale: 'collabHub' }, HitlBadge));
      },
    };
  },
});

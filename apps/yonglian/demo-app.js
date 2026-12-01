/* 生产变更工作台 · 交互演示（前端还原，静态数据） */
(function () {
  'use strict';
  var D = window.YL_DEMO || { changes: [], assessments: [], stock: [], files: [], report: {}, dingtalk: {}, departments: [] };
  document.body.classList.add('has-banner');

  var ROLES = [
    { id: 'sales', name: '销售负责人', dept: '销售部', desc: '发起变更、跟进会签与 ECN 发布' },
    { id: 'management', name: '管理层', dept: '管理层', desc: '批准 / 退回、文件核准、结案复核' },
    { id: 'quality', name: '品质负责人', dept: '品质部', desc: '品质验证、问题复核、结案提交' },
    { id: 'admin', name: '系统管理员', dept: '管理员', desc: '跨部门只读审计与追溯' }
  ];
  var NAV = [
    ['业务办理', [['dashboard', '总览工作台'], ['tasks', '我的待办'], ['changes', '变更中心']]],
    ['资料与追溯', [['trace', '变更版本追溯']]],
    ['组织与规则', [['departments', '部门职责']]],
    ['时效与协同', [['timeouts', '超时与代办']]],
    ['结案管理', [['closure', '结案与重开']]],
    ['消息协同', [['dingtalk', '钉钉与联系人']]]
  ];
  var STATUS_CLASS = { '草稿': '', '部门评估中': 'blue', '待上层决策': 'amber', '退回整改': 'red', '待工程文件修订': 'amber',
    '待ECN文件核准': 'amber', '待发布ECN': 'blue', '签收与执行中': 'blue', '待品质验证': 'amber', '待结案复核': 'amber', '已结案': 'green' };
  var STEPS = ['草稿', '部门会签', '上层决策', '文件修订核准', '发布 ECN', '签收与执行', '品质验证', '结案复核', '结案'];
  var state = { role: null, view: 'dashboard', detailId: null, tab: 'overview', q: '', status: '', trace: { customer: '', product: '', start: '', end: '' } };

  function $(sel) { return document.querySelector(sel); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function badge(s) { return '<span class="badge ' + (STATUS_CLASS[s] || '') + '">' + esc(s) + '</span>'; }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 2400); }
  function modal(title, body, actions) {
    $('#modalCard').innerHTML = '<h3>' + esc(title) + '</h3>' + body + '<div class="actions">' + (actions || '<button class="primary" data-close>知道了</button>') + '</div>';
    $('#modal').classList.remove('hidden');
  }
  function closeModal() { $('#modal').classList.add('hidden'); }
  function demoOnly() { modal('演示版只读', '<p>这是前端的交互演示，不连接真实后端，因此“' + '</p><p>新建、审批、退回、发送钉钉、结案等写操作不会生效。真实系统里这些动作由服务端校验身份、修订号与流程门槛后写入数据库并留痕。</p>'); }

  function byId(id) { for (var i = 0; i < D.changes.length; i++) if (String(D.changes[i].id) === String(id)) return D.changes[i]; return null; }
  function openIssues() { return D.changes.filter(function (c) { return c.status !== '已结案' && c.status !== '草稿'; }); }
  function returnCount() { return D.changes.filter(function (c) { return c.status === '退回整改'; }).length; }
  function statusCounts() {
    var out = {}; D.changes.forEach(function (c) { out[c.status] = (out[c.status] || 0) + 1; }); return out;
  }

  /* ---------- 登录 ---------- */
  function renderLogin() {
    $('#login').classList.remove('hidden');
    $('#app').classList.add('hidden');
    $('#roleCards').innerHTML = ROLES.map(function (r, i) {
      return '<button class="role-card" data-role="' + r.id + '"><i>' + (i + 1) + '</i><span><b>' + esc(r.name) + '</b><small>' + esc(r.dept) + ' · ' + esc(r.desc) + '</small></span></button>';
    }).join('');
    $('#roles').innerHTML = ROLES.map(function (r) { return '<span class="chip">' + esc(r.name) + '</span>'; }).join('') +
      '<span class="chip">无需密码</span><span class="chip">数据静态</span>';
  }
  function enter(roleId) {
    var role = ROLES.filter(function (r) { return r.id === roleId; })[0];
    state.role = role; state.view = 'dashboard'; state.detailId = null;
    $('#login').classList.add('hidden');
    $('#app').classList.remove('hidden');
    $('#who').textContent = role.name + ' · ' + role.dept;
    render();
  }

  /* ---------- 外壳 ---------- */
  function renderSide() {
    var html = NAV.map(function (group) {
      return '<div class="nav-group"><p>' + esc(group[0]) + '</p>' + group[1].map(function (item) {
        var active = state.view === item[0] || (state.view === 'detail' && item[0] === 'changes');
        return '<button class="nav-item" data-view="' + item[0] + '"' + (active ? ' aria-current="page"' : '') + '><span class="dot"></span>' + esc(item[1]) + '</button>';
      }).join('') + '</div>';
    }).join('');
    if (state.role.id === 'admin') html += '<div class="nav-group"><p>管理员</p><button class="nav-item" data-admin-note><span class="dot"></span>只读审计说明</button></div>';
    $('#side').innerHTML = html;
  }

  function heading(kicker, title, sub) {
    return '<div class="page-head"><div class="eyebrow">' + esc(kicker) + '</div><h1>' + esc(title) + '</h1><p>' + esc(sub) + '</p></div>';
  }

  /* ---------- 图表 ---------- */
  function trend(months) {
    if (!months.length) return '<div class="empty">暂无数据</div>';
    var w = 640, h = 190, left = 30, base = 150, step = (w - 60) / months.length;
    var max = Math.max.apply(null, months.map(function (m) { return m.n; }).concat([1]));
    var bars = months.map(function (m, i) {
      var x = left + step * i + step * 0.18, bh = Math.max(2, m.n / max * 120), y = base - bh;
      return '<g><title>' + esc(m.month) + '：' + m.n + ' 单</title><rect x="' + x + '" y="' + y + '" width="' + (step * 0.64) + '" height="' + bh + '" rx="4" fill="#a9c8f3"/><text x="' + (x + step * 0.32) + '" y="' + (base + 18) + '" text-anchor="middle" font-size="10" fill="#8298b0">' + esc(m.month.slice(2)) + '</text></g>';
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '">' + [0, 0.5, 1].map(function (k) {
      return '<line x1="' + left + '" y1="' + (base - k * 120) + '" x2="' + (w - 20) + '" y2="' + (base - k * 120) + '" stroke="#e7eef8" stroke-dasharray="3 5"/>';
    }).join('') + bars + '</svg>';
  }
  function donut(counts) {
    var colors = ['#4383c8', '#8fb8e0', '#e0a94b', '#c97a7a', '#5fb97a', '#b7c9dd'];
    var total = Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0) || 1;
    var acc = 0, arcs = '';
    Object.keys(counts).forEach(function (k, i) {
      var frac = counts[k] / total, start = acc * 2 * Math.PI - Math.PI / 2; acc += frac;
      var end = acc * 2 * Math.PI - Math.PI / 2, large = frac > 0.5 ? 1 : 0;
      var cx = 90, cy = 90, r = 62;
      var x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start), x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
      if (frac > 0.999) {
        arcs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + colors[i % colors.length] + '" stroke-width="20"/>';
      } else {
        arcs += '<path d="M ' + x1 + ' ' + y1 + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2 + ' ' + y2 + '" fill="none" stroke="' + colors[i % colors.length] + '" stroke-width="20"/>';
      }
    });
    var legend = Object.keys(counts).map(function (k, i) {
      return '<span><i style="background:' + colors[i % colors.length] + '"></i>' + esc(k) + ' ' + counts[k] + '</span>';
    }).join('');
    return '<svg viewBox="0 0 180 180" style="width:170px;height:170px">' + arcs +
      '<text x="90" y="86" text-anchor="middle" font-size="22" fill="#1d3047">' + total + '</text>' +
      '<text x="90" y="106" text-anchor="middle" font-size="10" fill="#8298b0">可见单据</text></svg>' +
      '<div class="legend">' + legend + '</div>';
  }

  /* ---------- 总览 ---------- */
  function viewDashboard() {
    var counts = statusCounts();
    var kpis = [
      ['在办变更', openIssues().length, '排除草稿与已结案'],
      ['我的待办', state.role.id === 'admin' ? '只读' : (state.role.id === 'management' ? 2 : 3), '按当前身份统计'],
      ['临期变更', 1, '三日内到期或已逾期'],
      ['退回整改', returnCount(), '修改后重新会签']
    ];
    var rows = D.changes.slice(0, 6).map(function (c) {
      return '<tr class="clickable" data-open="' + c.id + '"><td><b>' + esc(c.number) + '</b><br><small>' + esc(c.title) + '</small></td><td>' + esc(c.customer) + '<br><small>' + esc(c.product) + '</small></td><td class="nowrap">' + badge(c.status) + '</td><td class="nowrap">R' + c.revision + '</td><td class="nowrap">' + esc(c.delivery) + '</td></tr>';
    }).join('');
    var events = D.assessments.slice(0, 5).map(function (a) {
      return '<div style="padding:9px 0;border-bottom:1px solid var(--line)"><b style="font-size:13px">' + esc(a.department) + ' · ' + esc(a.decision) + '</b><br><small>' + esc(a.person) + ' · ' + esc(a.time) + '</small></div>';
    }).join('') || '<div class="empty">暂无协同动态</div>';
    return heading('OVERVIEW', (state.role.dept === '管理员' ? '审计总览' : state.role.dept + '工作台'), '演示模式：指标由静态示例数据计算，真实系统每 5 秒轮询服务端。') +
      '<div class="kpis">' + kpis.map(function (k) { return '<div class="kpi"><span>' + k[0] + '</span><b>' + k[1] + '<small style="font-size:13px;color:var(--muted)"> 单</small></b><small>' + k[2] + '</small></div>'; }).join('') + '</div>' +
      '<div class="two-col"><div class="card"><h2>变更申请趋势</h2><p class="sub">近 12 个月 · 按创建日期</p>' + trend(D.report.monthly || []) + '</div>' +
      '<div class="card"><h2>流程运行分布</h2><p class="sub">按当前阶段统计</p>' + donut(counts) + '</div></div>' +
      '<div class="two-col"><div class="card"><h2>变更跟踪台账</h2><p class="sub">按交期排序 · 点击行查看详情</p><div style="overflow:auto"><table><thead><tr><th>变更单</th><th>客户 / 料号</th><th>阶段</th><th>修订</th><th>交期</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
      '<div class="card"><h2>最新协同动态</h2><p class="sub">来自部门会签记录</p>' + events + '</div></div>' +
      '<div class="foot"><span>交互演示 · 数据为脱敏合成示例</span><a href="tour/">完整图文导览</a><a href="https://shuyanxiao50.github.io/projects/yonglian-ecn/">项目说明</a><a href="live.html">临时在线实例</a></div>';
  }

  /* ---------- 待办 ---------- */
  function viewTasks() {
    var map = { sales: ['部门评估中', '待工程文件修订', '待发布ECN'], management: ['待上层决策', '待ECN文件核准', '待结案复核'], quality: ['待品质验证', '签收与执行中'], admin: [] };
    var keys = map[state.role.id] || [];
    var list = D.changes.filter(function (c) { return keys.indexOf(c.status) >= 0; });
    var cards = list.map(function (c) {
      return '<div class="card" style="display:flex;gap:14px;align-items:flex-start"><div style="flex:1"><div style="font-size:12px;color:var(--muted)">' + esc(c.number) + ' · R' + c.revision + '</div><b>' + esc(c.title) + '</b><div style="color:var(--muted);font-size:12.5px;margin-top:4px">' + esc(c.status) + ' · 交期 ' + esc(c.delivery) + '</div></div><button class="primary" data-open="' + c.id + '">查看并处理</button></div>';
    }).join('');
    if (state.role.id === 'admin') return heading('MY ACTION ITEMS', '我的待办', '管理员为只读审计角色，不参与任何业务办理。') + '<div class="note">管理员可以查看全部单据、会签意见与留痕，但不能审批、退回或结案。</div>';
    return heading('MY ACTION ITEMS', '我的待办', '演示按身份筛选：' + state.role.name + ' 当前可办理的单据。') +
      (cards || '<div class="empty">当前没有分配给你的待办</div>');
  }

  /* ---------- 变更中心 ---------- */
  function viewChanges() {
    var q = state.q.toLowerCase(), st = state.status;
    var rows = D.changes.filter(function (c) {
      var hit = !q || [c.number, c.title, c.customer, c.product].join(' ').toLowerCase().indexOf(q) >= 0;
      return hit && (!st || c.status === st);
    }).map(function (c) {
      return '<tr class="clickable" data-open="' + c.id + '"><td><b>' + esc(c.number) + '</b><br><small>' + esc(c.title) + '</small></td><td>' + esc(c.customer) + '</td><td>' + esc(c.product) + '</td><td>' + esc(c.kind) + '</td><td class="nowrap">' + badge(c.status) + '</td><td class="nowrap">R' + c.revision + '</td><td class="nowrap">' + esc(c.delivery) + '</td></tr>';
    }).join('');
    var statuses = Object.keys(statusCounts());
    return heading('ENGINEERING CHANGE', '变更中心', '申请、评估、决策、执行与归档的完整链路。演示数据仅 8 张示例单。') +
      '<div class="card"><div class="toolbar"><input id="search" placeholder="搜索单号、客户、料号或主题" value="' + esc(state.q) + '"><select id="status"><option value="">全部阶段</option>' +
      statuses.map(function (s) { return '<option' + (s === st ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select><button class="primary" data-newchange>新建变更申请</button></div>' +
      '<div style="overflow:auto"><table><thead><tr><th>变更单</th><th>客户</th><th>料号</th><th>类型</th><th>阶段</th><th>修订</th><th>交期</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="empty">没有匹配的单据</td></tr>') + '</tbody></table></div></div>';
  }

  /* ---------- 详情 ---------- */
  function stepIndex(status) {
    var map = { '草稿': 0, '部门评估中': 1, '待上层决策': 2, '退回整改': 1, '待工程文件修订': 3, '待ECN文件核准': 3, '待发布ECN': 4, '签收与执行中': 5, '待品质验证': 6, '待结案复核': 7, '已结案': 8 };
    return map[status] == null ? 1 : map[status];
  }
  function viewDetail() {
    var c = byId(state.detailId);
    if (!c) return viewChanges();
    var idx = stepIndex(c.status);
    var steps = STEPS.map(function (s, i) {
      var cls = i < idx ? 'done' : (i === idx ? 'now' : '');
      return '<div class="step ' + cls + '"><i>' + (i < idx ? '✓' : i + 1) + '</i>' + esc(s) + '</div>';
    }).join('');
    var tabs = [['overview', '变更内容'], ['assess', '部门会签'], ['stock', '存量处置'], ['files', '文件版本'], ['exec', '执行反馈'], ['timeline', '流程留痕'], ['ai', '评估助手'], ['chain', '影响与排产']];
    return '<button class="link" data-back>← 返回变更中心</button>' +
      '<div class="detail-head"><div class="no"><b>' + esc(c.number) + '</b> · R' + c.revision + ' ' + badge(c.status) + (c.demo ? ' <span class="badge">演示单据</span>' : '') + '</div><h1>' + esc(c.title) + '</h1>' +
      '<div class="detail-meta"><div><span>客户</span><b>' + esc(c.customer) + '</b></div><div><span>产品料号</span><b>' + esc(c.product) + '</b></div><div><span>要求交期</span><b>' + esc(c.delivery) + '</b></div><div><span>切换条件</span><b>' + esc(c.effective || '—') + '</b></div></div></div>' +
      '<div class="steps">' + steps + '</div>' +
      '<div class="tabs">' + tabs.map(function (t) { return '<button class="tab" data-tab="' + t[0] + '"' + (state.tab === t[0] ? ' aria-selected="true"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tab-body">' + tabBody(c) + '</div>';
  }
  function tabBody(c) {
    var t = state.tab;
    if (t === 'overview') {
      return '<dl class="kv"><dt>变更类型</dt><dd>' + esc(c.kind) + ' · ' + esc(c.scenario) + '</dd><dt>变更原因</dt><dd>' + esc(c.reason) + '</dd><dt>变更前</dt><dd>' + esc(c.before) + '</dd><dt>变更后</dt><dd>' + esc(c.after) + '</dd><dt>参与部门</dt><dd>' + (c.departments || []).map(function (d) { return '<span class="chip">' + esc(d) + '</span>'; }).join('') + '</dd></dl>' +
        '<div class="note" style="margin-top:14px">真实系统里本页按企业 ECR／ECN 原表栏目组织表单，各部门只能填写自己当前待办行，其它区域只读。</div>';
    }
    if (t === 'assess') {
      var rows = c.id === 2 && D.assessments.length
        ? D.assessments.map(function (a) { return '<tr><td><b>' + esc(a.department) + '</b></td><td>' + esc(a.decision) + '</td><td>' + esc(a.opinion) + (a.fields && a.fields.length ? '<br><small>' + esc(a.fields.join('；')) + '</small>' : '') + '</td><td>' + esc(a.person) + '<br><small>' + esc(a.time) + '</small></td></tr>'; }).join('')
        : (c.departments || []).map(function (d) { return '<tr><td><b>' + esc(d) + '</b></td><td>' + (c.statusKey === 'assessing' ? '<span class="badge amber">待签核</span>' : '<span class="badge green">已通过</span>') + '</td><td>' + (c.statusKey === 'assessing' ? '尚未提交意见' : '已核实，按措施执行') + '</td><td>—</td></tr>'; }).join('');
      return '<table><thead><tr><th>部门</th><th>结论</th><th>意见与依据</th><th>办理人 / 时间</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="note" style="margin-top:12px">任一审批部门否决即整单退回并停止后续签核；旧意见保留，新修订全体重审。</div>';
    }
    if (t === 'stock') {
      var st = c.id === 2 && D.stock.length ? D.stock : ['原材料', '采购在途', '在制品', '半成品', '成品'].map(function (k) { return { type: k, item: c.product + ' 关联' + k, qty: null, unit: '件', disposition: '待核实', owner: '仓库物料部', done: false }; });
      var rows2 = st.map(function (s) { return '<tr><td><b>' + esc(s.type) + '</b></td><td>' + esc(s.item) + '</td><td>' + (s.qty == null ? '<span class="badge amber">未知</span>' : esc(s.qty) + ' ' + esc(s.unit)) + '</td><td>' + esc(s.disposition || '待核实') + '</td><td>' + esc(s.owner) + '</td><td>' + (s.done ? '<span class="badge green">已完成</span>' : '<span class="badge amber">待处置</span>') + '</td></tr>'; }).join('');
      return '<table><thead><tr><th>类别</th><th>对象</th><th>数量</th><th>处置方式</th><th>责任部门</th><th>状态</th></tr></thead><tbody>' + rows2 + '</tbody></table>' +
        '<div class="note" style="margin-top:12px">五类存量逐项核实；数量未知保持“未知”，不会默认为 0。</div>';
    }
    if (t === 'files') {
      if (c.id === 3 && D.files.length) {
        return '<table><thead><tr><th>文件</th><th>旧版本</th><th>新版本</th><th>状态</th></tr></thead><tbody>' + D.files.map(function (f) { return '<tr><td>' + esc(f.name) + '</td><td>' + esc(f.old) + '</td><td>' + esc(f.new) + '</td><td><span class="badge green">已登记</span></td></tr>'; }).join('') + '</tbody></table>';
      }
      return '<div class="empty">本演示单据未登记受控文件修订。真实系统里工程登记旧／新版本，管理层核准后才能发布 ECN。</div>';
    }
    if (t === 'exec') {
      return '<div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><span>签收</span><b style="font-size:20px">已签收</b><small>签收≠完成</small></div><div class="kpi"><span>执行反馈</span><b style="font-size:20px">待反馈</b><small>须填落实证据</small></div><div class="kpi"><span>实际生效</span><b style="font-size:20px">待确认</b><small>审批不自动生效</small></div></div>' +
        '<div class="note">执行完成后由责任部门提交证据；存在执行问题时转责任部门整改，品质复核后才可继续。</div>';
    }
    if (t === 'timeline') {
      var items = [['创建 ECR', c.created], ['提交部门评估', c.created]];
      (c.id === 2 ? D.assessments : []).forEach(function (a) { items.push([a.department + ' ' + a.decision, a.time]); });
      if (['待工程文件修订', '待ECN文件核准', '待发布ECN', '签收与执行中', '待品质验证', '待结案复核', '已结案'].indexOf(c.status) >= 0) items.push(['管理层批准', '—']);
      if (['待发布ECN', '签收与执行中', '待品质验证', '待结案复核', '已结案'].indexOf(c.status) >= 0) items.push(['发布 ECN', '—']);
      if (c.status === '已结案') items.push(['品质结案 · 管理层复核', '—']);
      return items.map(function (i) { return '<div style="padding:9px 0;border-bottom:1px dashed var(--line)"><b style="font-size:13px">' + esc(i[0]) + '</b><span style="float:right;color:var(--muted);font-size:12px">' + esc(i[1]) + '</span></div>'; }).join('') +
        '<div class="note" style="margin-top:12px">真实系统记录每次修改前后值、提交快照、部门评估与审批/发布/生效，旧日志不覆盖。</div>';
    }
    if (t === 'ai') {
      return '<div class="ai-box"><h3>本机 Ollama AI · 初步咨询（示例回答）</h3>' +
        '<p><b>初步判断：</b>信息不足，需补充确认。客户要求把纸箱印刷从单黑改成双色，需先确认图稿、打样、旧箱库存及成本影响。</p>' +
        '<p><b>判断依据：</b>尺寸不变但印刷变更可能影响纸箱强度与客户认可度；旧箱库存需明确处置方案（改作他用／返工／报废）；客户未明确费用承担。</p>' +
        '<p><b>建议向部门确认：</b>工程部核对 BOM 与包装规范；采购部确认双色印刷供应商打样与报价；品质部验证边压强度。</p>' +
        '<p><small>引用 21 条证据 · 模型 qwen3:4b · 数据不出内网 · 建议不计入审批，需人工确认后采用。</small></p></div>' +
        '<div style="display:flex;gap:10px;margin-top:12px"><input style="flex:1;padding:9px 12px;border:1px solid var(--line);border-radius:8px" placeholder="例如：这次变更需要工程、采购和品质先核对哪些风险？" id="aiq"><button class="primary" data-ai>发送给本机 AI</button></div>' +
        '<div class="note" style="margin-top:12px">演示版不会真的调用模型；真实系统通过服务端异步任务调用本机 Ollama，返回证据、缺失项与进度。</div>';
    }
    if (t === 'chain') {
      return '<div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><span>影响工单</span><b style="font-size:22px">4 张</b><small>关联 4 个交付批次</small></div><div class="kpi"><span>当前齐套</span><b style="font-size:22px">1 / 4</b><small>按完全齐套工单</small></div><div class="kpi"><span>延期订单</span><b style="font-size:22px">0 → 1</b><small>重排前后对比</small></div><div class="kpi"><span>换线费用</span><b style="font-size:22px">¥400</b><small>工时 × 产线小时成本</small></div></div>' +
        '<table><thead><tr><th>传导路径</th><th>BOM 依据</th><th>工单 / 客户</th><th>批次 / 交期</th></tr></thead><tbody>' +
        [['外箱（新版）→ 六类网线', '变更后 B 版', 'WO-1 / 客户 S', 'BATCH-WO-1 · 12-02'],
         ['内衬隔板 → 六类网线', '变更前后一致', 'WO-1 / 客户 S', 'BATCH-WO-1 · 12-02'],
         ['外箱（旧版）→ 共享包装成品', '变更前 A 版', 'WO-4 / 客户 T', 'BATCH-WO-4 · 11-29']].map(function (r) {
          return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
        '<div class="note" style="margin-top:12px">齐套按交期逐工单分配库存、在制与在途，预留量不自动挪用；替代／挪用建议需人工确认，不计入齐套。</div>';
    }
    return '';
  }

  /* ---------- 追溯 ---------- */
  function viewTrace() {
    var rows = (D.report.rows || []).filter(function (r) {
      return (!state.trace.customer || r.customer === state.trace.customer) && (!state.trace.product || r.product === state.trace.product);
    });
    var customers = (D.report.customers || []);
    var max = Math.max.apply(null, customers.map(function (c) { return c.n; }).concat([1]));
    var bars = customers.map(function (c) {
      return '<div style="display:flex;align-items:center;gap:10px;margin:8px 0"><span style="width:110px;font-size:12.5px">' + esc(c.name) + '</span><span style="flex:1;height:8px;background:#eef3fa;border-radius:5px;overflow:hidden"><i style="display:block;height:100%;width:' + (c.n / max * 100) + '%;background:#82b2e5"></i></span><b style="font-size:12.5px">' + c.n + '</b></div>';
    }).join('');
    var opts = function (key) {
      var vals = []; (D.report.rows || []).forEach(function (r) { if (vals.indexOf(r[key]) < 0) vals.push(r[key]); });
      return vals.map(function (v) { return '<option' + (state.trace[key] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
    };
    return heading('CHANGE HISTORY & REPORTS', '变更版本追溯与报表', '按客户、料号与时间还原历次变更。演示数据含 40 张示例单与 12 个月趋势。') +
      '<div class="card"><div class="toolbar"><select id="trCustomer"><option value="">全部客户</option>' + opts('customer') + '</select><select id="trProduct"><option value="">全部料号</option>' + opts('product') + '</select><button class="primary" data-trace>生成报表</button><button data-trace-reset>清除条件</button></div>' +
      '<div class="kpis"><div class="kpi"><span>变更单数</span><b>' + (D.report.changes || 0) + '</b><small>按单号去重</small></div><div class="kpi"><span>ECR 修订数</span><b>' + (D.report.revisions || 0) + '</b><small>含退回后重修订</small></div><div class="kpi"><span>涉及产品</span><b>' + (D.report.products || 0) + '</b><small>按工厂/客户/料号</small></div><div class="kpi"><span>可见文件修订</span><b>29</b><small>遵循附件授权</small></div></div></div>' +
      '<div class="two-col"><div class="card"><h2>客户变更频次</h2><p class="sub">按单号去重</p>' + bars + '</div><div class="card"><h2>月度变更趋势</h2><p class="sub">近 12 个月</p>' + trend(D.report.monthly || []) + '</div></div>' +
      '<div class="card"><h2>历次变更明细</h2><div style="overflow:auto"><table><thead><tr><th>变更单</th><th>客户</th><th>料号</th><th>修订</th><th>状态</th><th>日期</th></tr></thead><tbody>' +
      (rows.map(function (r) { return '<tr><td><b>' + esc(r.number) + '</b></td><td>' + esc(r.customer) + '</td><td>' + esc(r.product) + '</td><td class="nowrap">R' + r.revision + '</td><td class="nowrap">' + badge(r.status) + '</td><td class="nowrap">' + esc(r.date) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="empty">当前条件没有记录</td></tr>') +
      '</tbody></table></div></div>';
  }

  /* ---------- 结案 ---------- */
  function viewClosure() {
    var gates = [
      ['当前修订所有执行部门已签收并反馈完成', '按执行任务逐部门核对', true],
      ['五类存量逐项核实并完成批准处置', '原材料/在途/在制/半成品/成品', true],
      ['所有问题完成责任部门整改及品质复核', '品质确认事件为独立记录', true],
      ['ECR/ECN、实际生效、旧工单与归档依据齐备', '文件版本与生效记录', true],
      ['执行完成时间与落实证据', '仅有签收不算完成', true],
      ['库存为 0 时需有核实人', '未知不等于 0', true],
      ['登记问题须有品质复核证据', '不能只勾选已解决', true],
      ['归档编号与保管人已登记', '保存年限策略快照', true],
      ['遗留补齐项均有期限与责任人', '未补齐不得关闭', true],
      ['管理层独立复核（双人结案）', '品质提交后由管理层批准', true]
    ];
    var rows = D.changes.filter(function (c) { return ['签收与执行中', '待品质验证', '待结案复核', '已结案'].indexOf(c.status) >= 0; });
    return heading('CLOSURE CONTROL', '结案与重开', '品质验证 → 管理层复核 → 归档；遗留项未补齐不得关闭，重开保留原结案事实。') +
      '<div class="card"><h2>关闭条件方案 · 已启用</h2><p class="sub">YL-CLOSE-2026.2 · 十项硬门槛</p><div class="gates">' +
      gates.map(function (g) { return '<div class="gate' + (g[2] ? '' : ' warn') + '"><i>✓</i><div><b>' + esc(g[0]) + '</b><small>' + esc(g[1]) + '</small></div></div>'; }).join('') + '</div></div>' +
      '<div class="card"><h2>结案办理清单</h2><div style="overflow:auto"><table><thead><tr><th>变更单</th><th>当前阶段</th><th>原结案事实</th><th>办理</th></tr></thead><tbody>' +
      (rows.map(function (c) { return '<tr><td><b>' + esc(c.number) + '</b><br><small>' + esc(c.title) + '</small></td><td>' + badge(c.status) + '</td><td>' + (c.status === '已结案' ? '已结案' : '尚未结案') + '</td><td><button class="primary" data-demo>结案</button> <button data-demo>重开</button></td></tr>'; }).join('') || '<tr><td colspan="4" class="empty">暂无处于结案阶段的单据</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="note">真实系统中结案按钮按当前任务办理人显示；缺项时只能退回整改，不能批准。演示版点击会提示只读。</div>';
  }

  /* ---------- 钉钉 ---------- */
  function viewDingtalk() {
    var contacts = (D.dingtalk.contacts || []).map(function (c) {
      return '<tr><td>' + esc(c.dept) + '</td><td>' + esc(c.mobile || '未登记') + '</td><td>' + (c.state === 'active' ? '<span class="badge green">已确认</span>' : '<span class="badge amber">待核对</span>') + '</td></tr>';
    }).join('') || '<tr><td colspan="3" class="empty">演示库未包含联系人</td></tr>';
    var outbox = (D.dingtalk.outbox || []).map(function (o) {
      return '<div style="padding:9px 0;border-bottom:1px dashed var(--line)"><b style="font-size:13px">' + esc(o.title) + '</b><span style="float:right;color:var(--muted);font-size:12px">' + esc(o.time) + '</span><br><small>' + esc(o.state) + (o.code ? ' · errcode ' + esc(o.code) : '') + '</small></div>';
    }).join('') || '<div class="empty">暂无发送记录</div>';
    return heading('DINGTALK COLLABORATION', '钉钉与联系人', '本人手机号与部门任务关联，消息发送与签收分开留痕。') +
      '<div class="card"><h2>部门联系人</h2><p class="sub">号码脱敏显示，完整号码不会返回前端</p><table><thead><tr><th>部门</th><th>手机号</th><th>绑定状态</th></tr></thead><tbody>' + contacts + '</tbody></table></div>' +
      '<div class="card"><h2>钉钉发送记录</h2><p class="sub">预览 → 确认 → 发送；失败留错误码，不伪造成功</p>' + outbox + '</div>' +
      '<div class="note">真实系统需要钉钉群机器人凭据与局域网回链；演示版不发送任何消息。</div>';
  }

  /* ---------- 部门 ---------- */
  function viewDepartments() {
    var missions = {
      '销售部': '客户需求、报价与费用承担、成品处置', '工程技术部': '技术可行性、BOM／图纸／规范及版本修订',
      '采购部': '供应商反馈、采购在途、材料价格与采购处置', '计划部 / PMC': '在制、资源与交期评估、工单和版本切换',
      '生产部': '工装设备、现场实施、返工与执行证据', '品质部': '质量风险、检验验证、问题复核与结案',
      '仓库物料部': '实物存量核实、新旧料隔离与处置反馈', '财务部': '变更成本、损失与费用方案复核',
      '管理层': '变更决策、退回整改、ECN 文件核准、超时协调'
    };
    return heading('RESPONSIBILITY & ACCESS', '部门职责与权限', '十个部门（含管理层）的职责、必填事实与权限边界。') +
      '<div class="depts">' + D.departments.map(function (d) {
        return '<div class="dept"><b>' + esc(d.name) + '</b><p>' + esc(missions[d.name] || '按流程参与会签与执行') + '</p></div>';
      }).join('') + '</div>' +
      '<div class="note" style="margin-top:14px">权限由服务端校验：不同部门只看到自己的待办与可见文件；管理员跨部门只读；一票否决不可被上层覆盖。</div>';
  }

  /* ---------- 超时 ---------- */
  function viewTimeouts() {
    return heading('DEADLINE & ESCALATION', '超时与代办', '任务按阶段冻结时限，分级提醒与升级；离岗代理保留责任与截止时间。') +
      '<div class="card"><table><thead><tr><th>阶段</th><th>时限</th><th>预警</th><th>升级</th></tr></thead><tbody>' +
      [['部门评估', '24 小时', '剩余 25% / 2 小时', '到期后 2 / 8 / 24 小时逐级'],
       ['管理层决策', '24 小时', '同上', '逐级通知部门负责人与管理层'],
       ['执行反馈', '48 小时', '同上', '超时 7 天进入每周清单'],
       ['品质验证', '48 小时', '同上', '同上']].map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="note">演示版展示规则；真实系统的提醒按自然小时计算，服务每 15 秒巡检，恢复后补查，不自动审批或延期。</div>';
  }

  /* ---------- 路由 ---------- */
  function render() {
    if (!state.role) return;
    renderSide();
    var html = '';
    if (state.view === 'dashboard') html = viewDashboard();
    else if (state.view === 'tasks') html = viewTasks();
    else if (state.view === 'changes') html = viewChanges();
    else if (state.view === 'detail') html = viewDetail();
    else if (state.view === 'trace') html = viewTrace();
    else if (state.view === 'closure') html = viewClosure();
    else if (state.view === 'dingtalk') html = viewDingtalk();
    else if (state.view === 'departments') html = viewDepartments();
    else if (state.view === 'timeouts') html = viewTimeouts();
    $('#view').innerHTML = html;
    var labels = { dashboard: '总览工作台', tasks: '我的待办', changes: '变更中心', detail: '工程变更单', trace: '变更版本追溯', closure: '结案与重开', dingtalk: '钉钉与联系人', departments: '部门职责', timeouts: '超时与代办' };
    $('#crumb').textContent = '生产变更协同系统 / ' + (labels[state.view] || '总览工作台');
    window.scrollTo(0, 0);
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var roleBtn = t.closest('[data-role]');
    if (roleBtn) { enter(roleBtn.getAttribute('data-role')); return; }
    var nav = t.closest('[data-view]');
    if (nav) { state.view = nav.getAttribute('data-view'); state.detailId = null; render(); return; }
    var open = t.closest('[data-open]');
    if (open) { state.detailId = open.getAttribute('data-open'); state.view = 'detail'; state.tab = 'overview'; render(); return; }
    var tab = t.closest('[data-tab]');
    if (tab) { state.tab = tab.getAttribute('data-tab'); render(); return; }
    if (t.closest('[data-back]')) { state.view = 'changes'; state.detailId = null; render(); return; }
    if (t.closest('[data-demo]') || t.closest('[data-newchange]')) { demoOnly(); return; }
    if (t.closest('[data-admin-note]')) { modal('管理员只读', '<p>管理员可跨部门查看全部单据、会签意见、文件版本与操作留痕，用于审计与追责；不能审批、退回、发布或结案。</p>'); return; }
    if (t.closest('[data-trace]')) {
      state.trace.customer = ($('#trCustomer') || {}).value || '';
      state.trace.product = ($('#trProduct') || {}).value || '';
      render(); toast('已按所选条件生成报表（演示数据）'); return;
    }
    if (t.closest('[data-trace-reset]')) { state.trace = { customer: '', product: '', start: '', end: '' }; render(); return; }
    if (t.closest('[data-ai]')) {
      modal('本机 AI 咨询（演示）', '<p><b>初步判断：</b>需补充图稿版本、打样与旧箱库存处置意见。</p><p><b>建议确认：</b>工程核对包装规范与尺寸公差；采购确认双色印刷打样与报价；品质确认边压强度。</p><p><small>真实系统由本机 Ollama（qwen3:4b）生成，带证据引用与缺失项，需人工确认后写入意见。</small></p>');
      return;
    }
    if (t.closest('[data-close]')) { closeModal(); return; }
    if (t.id === 'modal') { closeModal(); }
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'search') { state.q = ev.target.value; var v = state.view; render(); state.view = v; var box = $('#search'); if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); } }
  });
  document.addEventListener('change', function (ev) {
    if (ev.target.id === 'status') { state.status = ev.target.value; render(); }
  });
  $('#btnLogout').addEventListener('click', function () { state.role = null; $('#app').classList.add('hidden'); renderLogin(); });
  $('#btnGuide').addEventListener('click', function () { location.href = 'tour/'; });
  $('#modal').addEventListener('click', function (ev) { if (ev.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });

  renderLogin();
})();

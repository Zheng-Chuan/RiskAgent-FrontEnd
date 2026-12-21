import { requestTool } from "../../src/api/tool-request.ts";

(function () {
  "use strict";

  const state = {
    mode: "compare_wiki", // "compare_wiki" | "query" | "compare"
    loading: false,
    pathsCollapsed: false,
    apiKey: "",
    zoom: 1,
    panX: 0,
    panY: 0,
    graphData: { nodes: [], edges: [] },
  };

  const el = {
    statusPill: document.getElementById("status-pill"),
    statusText: document.getElementById("status-text"),
    wikiLintPill: document.getElementById("wiki-lint-pill"),
    wikiLintText: document.getElementById("wiki-lint-text"),
    apiKeyInput: document.getElementById("api-key-input"),
    saveKeyBtn: document.getElementById("save-key-btn"),
    modeCompareWikiBtn: document.getElementById("mode-compare-wiki-btn"),
    modeQueryBtn: document.getElementById("mode-query-btn"),
    modeCompareBtn: document.getElementById("mode-compare-btn"),
    useGraphWrap: document.getElementById("use-graph-wrap"),
    useGraphCheckbox: document.getElementById("use-graph-checkbox"),
    maxHopsSelect: document.getElementById("max-hops-select"),
    queryForm: document.getElementById("query-form"),
    questionInput: document.getElementById("question-input"),
    submitBtn: document.getElementById("submit-btn"),
    presetChips: document.getElementById("preset-chips"),
    errorBanner: document.getElementById("error-banner"),
    emptyState: document.getElementById("empty-state"),
    compareWikiView: document.getElementById("compare-wiki-view"),
    singleView: document.getElementById("single-view"),
    compareView: document.getElementById("compare-view"),
    wikiDiffJaccardBadge: document.getElementById("wiki-diff-jaccard-badge"),
    wikiDiffMetricsGrid: document.getElementById("wiki-diff-metrics-grid"),
    wikiUnifiedTbody: document.getElementById("wiki-unified-tbody"),
    cwGraphMeta: document.getElementById("cw-graph-meta"),
    cwGraphEntities: document.getElementById("cw-graph-entities"),
    cwGraphAnswer: document.getElementById("cw-graph-answer"),
    cwGraphCitesCount: document.getElementById("cw-graph-cites-count"),
    cwGraphCitations: document.getElementById("cw-graph-citations"),
    cwWikiMeta: document.getElementById("cw-wiki-meta"),
    cwWikiPagesRow: document.getElementById("cw-wiki-pages-row"),
    cwWikiLinksRow: document.getElementById("cw-wiki-links-row"),
    cwWikiInspector: document.getElementById("cw-wiki-inspector"),
    cwWikiAnswer: document.getElementById("cw-wiki-answer"),
    cwWikiCitesCount: document.getElementById("cw-wiki-cites-count"),
    cwWikiCitations: document.getElementById("cw-wiki-citations"),
    metricsStrip: document.getElementById("metrics-strip"),
    graphSvg: document.getElementById("graph-svg"),
    resetZoomBtn: document.getElementById("reset-zoom-btn"),
    inspectorBox: document.getElementById("inspector-box"),
    answerModeBadge: document.getElementById("answer-mode-badge"),
    answerBody: document.getElementById("answer-body"),
    seedEntitiesRow: document.getElementById("seed-entities-row"),
    pathsCount: document.getElementById("paths-count"),
    togglePathsBtn: document.getElementById("toggle-paths-btn"),
    pathsList: document.getElementById("paths-list"),
    citationsCount: document.getElementById("citations-count"),
    citationsList: document.getElementById("citations-list"),
    diffJaccardBadge: document.getElementById("diff-jaccard-badge"),
    diffMetricsGrid: document.getElementById("diff-metrics-grid"),
    cmpGraphMeta: document.getElementById("cmp-graph-meta"),
    cmpGraphAnswer: document.getElementById("cmp-graph-answer"),
    cmpGraphCitations: document.getElementById("cmp-graph-citations"),
    cmpNographMeta: document.getElementById("cmp-nograph-meta"),
    cmpNographAnswer: document.getElementById("cmp-nograph-answer"),
    cmpNographCitations: document.getElementById("cmp-nograph-citations"),
  };

  const DEFAULT_PRESETS = [
    "What is CVA and how does it relate to counterparty credit risk?",
    "How does FRTB regulate market risk and trading book?",
    "What is the difference between CVA and DVA in Basel III?",
    "How do Delta, Gamma, and Vega measure option sensitivities?",
  ];

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (state.apiKey) {
      headers["X-API-Key"] = state.apiKey;
    }
    return headers;
  }

  function showError(msg) {
    if (!msg) {
      el.errorBanner.textContent = "";
      el.errorBanner.classList.add("hidden");
      return;
    }
    el.errorBanner.textContent = msg;
    el.errorBanner.classList.remove("hidden");
  }

  function submitLabel(mode) {
    if (mode === "compare_wiki") return "运行双架构对比";
    if (mode === "compare") return "运行 A/B 对比";
    return "执行推理";
  }

  function setMode(mode) {
    state.mode = mode;
    el.modeCompareWikiBtn.classList.toggle("active", mode === "compare_wiki");
    el.modeQueryBtn.classList.toggle("active", mode === "query");
    el.modeCompareBtn.classList.toggle("active", mode === "compare");
    el.useGraphWrap.classList.toggle("hidden", mode !== "query");
    el.submitBtn.textContent = submitLabel(mode);
  }

  function renderPresets(items) {
    el.presetChips.innerHTML = "";
    (items || DEFAULT_PRESETS).forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => {
        el.questionInput.value = q;
        runSubmit();
      });
      el.presetChips.appendChild(btn);
    });
  }

  async function refreshReadyz() {
    el.statusPill.className = "status-pill";
    el.statusText.textContent = "检查中...";
    try {
      const res = await requestTool("/graph/readyz");
      const data = await res.json();
      if (res.ok && data.status === "ready") {
        el.statusPill.className = "status-pill status-ok";
        const graphInfo = data.neo4j_enabled
          ? `Neo4j ${data.entities_count} 实体 / ${data.relationships_count} 边`
          : "离线图索引模式";
        el.statusText.textContent = `就绪 · ${data.chunks_count} 切片 · ${graphInfo}`;
        if (el.wikiLintPill && el.wikiLintText) {
          const pagesCount = Number(data.wiki_pages_count || 0);
          const lintOk = Boolean(data.wiki_lint_passed);
          el.wikiLintPill.className = `status-pill ${lintOk ? "status-ok" : "status-err"}`;
          el.wikiLintText.textContent = `Wiki: ${pagesCount} 页 · ${lintOk ? "Lint 通过" : "Lint 异常"} (${Number(data.wiki_broken_links_count || 0)} 断链)`;
        }
      } else {
        el.statusPill.className = "status-pill status-err";
        el.statusText.textContent = `未就绪: ${data.error || data.status}`;
      }
    } catch {
      el.statusPill.className = "status-pill status-err";
      el.statusText.textContent = "服务不可达";
    }
  }

  function formatAnswerHtml(answerText) {
    const safe = escapeHtml(answerText || "");
    return safe.replace(/\[([^\]]+::chunk_\d+)\]/g, (_, cid) => {
      return `<button type="button" class="inline-cite" data-cite-id="${escapeHtml(cid)}">[${escapeHtml(cid)}]</button>`;
    });
  }

  function highlightCitation(chunkId) {
    if (!chunkId) return;
    document.querySelectorAll(".citation-card").forEach((node) => {
      node.classList.remove("highlighted");
      if (node.dataset.chunkId === chunkId) {
        node.classList.add("highlighted");
        node.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  function bindInlineCitations(container) {
    container.querySelectorAll(".inline-cite").forEach((btn) => {
      btn.addEventListener("click", () => highlightCitation(btn.dataset.citeId));
    });
  }

  function renderMetrics(container, items) {
    container.innerHTML = items
      .map(
        (m) => `
      <div class="metric-box">
        <div class="metric-label">${escapeHtml(m.label)}</div>
        <div class="metric-value">${escapeHtml(m.value)}</div>
      </div>`
      )
      .join("");
  }

  function computeNodePositions(nodes, edges, width, height) {
    if (!nodes.length) return new Map();
    const layers = { 0: [], 1: [], 2: [] };
    nodes.forEach((n) => {
      const h = n.role === "seed" ? 0 : n.hop >= 2 ? 2 : 1;
      layers[h].push(n);
    });

    const activeLayers = [0, 1, 2].filter((k) => layers[k].length > 0);
    const pos = new Map();
    const padX = 110;
    const usableW = Math.max(200, width - padX * 2);

    activeLayers.forEach((layerKey, lIdx) => {
      const list = layers[layerKey];
      const x = activeLayers.length === 1 ? width / 2 : padX + (lIdx / (activeLayers.length - 1)) * usableW;
      const stepY = height / (list.length + 1);
      list.forEach((node, idx) => {
        const jitterX = ((idx % 2) * 2 - 1) * (list.length > 5 ? 18 : 0);
        pos.set(node.id, { x: x + jitterX, y: stepY * (idx + 1) });
      });
    });

    // 轻度弹簧迭代避免边重叠
    for (let iter = 0; iter < 18; iter++) {
      edges.forEach((e) => {
        const a = pos.get(e.head);
        const b = pos.get(e.tail);
        if (!a || !b) return;
        const dy = b.y - a.y;
        a.y += dy * 0.035;
        b.y -= dy * 0.035;
      });
      nodes.forEach((n) => {
        const p = pos.get(n.id);
        if (!p) return;
        p.x = Math.max(48, Math.min(width - 48, p.x));
        p.y = Math.max(36, Math.min(height - 36, p.y));
      });
    }
    return pos;
  }

  function renderGraph(graph) {
    const svg = el.graphSvg;
    svg.innerHTML = "";
    el.inspectorBox.classList.add("hidden");
    const nodes = (graph && graph.nodes) || [];
    const edges = (graph && graph.edges) || [];

    if (!nodes.length) {
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", "380");
      text.setAttribute("y", "220");
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("fill", "#64748B");
      text.setAttribute("font-size", "13");
      text.textContent = "本次检索未产生图扩展路径（可切换关键词、提高跳数或确认已启用图扩展）。";
      svg.appendChild(text);
      return;
    }

    const ns = "http://www.w3.org/2000/svg";
    const width = 760;
    const height = 440;
    const pos = computeNodePositions(nodes, edges, width, height);

    const defs = document.createElementNS(ns, "defs");
    defs.innerHTML = `
      <marker id="arrow" viewBox="0 0 10 10" refX="20" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8"></path>
      </marker>
    `;
    svg.appendChild(defs);

    const rootG = document.createElementNS(ns, "g");
    const applyTransform = () => {
      rootG.setAttribute("transform", `translate(${state.panX}, ${state.panY}) scale(${state.zoom})`);
    };
    applyTransform();
    svg.appendChild(rootG);

    const edgeElems = [];
    edges.forEach((edge) => {
      const p1 = pos.get(edge.head);
      const p2 = pos.get(edge.tail);
      if (!p1 || !p2) return;

      const line = document.createElementNS(ns, "line");
      line.setAttribute("stroke", "#CBD5E1");
      line.setAttribute("stroke-width", "1.7");
      line.setAttribute("marker-end", "url(#arrow)");

      const label = document.createElementNS(ns, "text");
      label.setAttribute("class", "graph-edge-label");
      label.setAttribute("text-anchor", "middle");
      label.textContent = edge.relation;

      const updateLine = () => {
        line.setAttribute("x1", p1.x);
        line.setAttribute("y1", p1.y);
        line.setAttribute("x2", p2.x);
        line.setAttribute("y2", p2.y);
        label.setAttribute("x", (p1.x + p2.x) / 2);
        label.setAttribute("y", (p1.y + p2.y) / 2 - 4);
      };
      updateLine();

      const showEdgeInfo = () => {
        el.inspectorBox.classList.remove("hidden");
        el.inspectorBox.innerHTML = `
          <strong>关系路径：</strong>${escapeHtml(edge.head)} <code>-[${escapeHtml(edge.relation)} · ${(Number(edge.confidence || 0)).toFixed(2)}]-&gt;</code> ${escapeHtml(edge.tail)}<br/>
          <strong>来源切片：</strong><code>${escapeHtml(edge.source_chunk_id || "N/A")}</code><br/>
          <strong>证据摘要：</strong>${escapeHtml(edge.evidence_text || edge.evidence_span || "暂无原文证据字段")}
        `;
        if (edge.source_chunk_id) {
          highlightCitation(edge.source_chunk_id);
        }
      };

      line.addEventListener("click", showEdgeInfo);
      label.addEventListener("click", showEdgeInfo);
      rootG.appendChild(line);
      rootG.appendChild(label);
      edgeElems.push({ edge, updateLine });
    });

    nodes.forEach((node) => {
      const p = pos.get(node.id);
      if (!p) return;
      const g = document.createElementNS(ns, "g");
      g.style.cursor = "pointer";

      const fill = node.role === "seed" ? "#4F46E5" : node.hop >= 2 ? "#0EA5E9" : "#059669";
      const radius = node.role === "seed" ? 13 : 10;

      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("cx", p.x);
      circle.setAttribute("cy", p.y);
      circle.setAttribute("r", String(radius));
      circle.setAttribute("fill", fill);
      circle.setAttribute("stroke", "#FFFFFF");
      circle.setAttribute("stroke-width", "2.2");

      const text = document.createElementNS(ns, "text");
      text.setAttribute("class", "graph-node-label");
      text.setAttribute("x", p.x);
      text.setAttribute("y", p.y + radius + 13);
      text.setAttribute("text-anchor", "middle");
      text.textContent = node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label;

      g.appendChild(circle);
      g.appendChild(text);

      let dragging = false;
      let startX = 0;
      let startY = 0;

      circle.addEventListener("mousedown", (ev) => {
        ev.stopPropagation();
        dragging = true;
        startX = ev.clientX;
        startY = ev.clientY;
      });

      window.addEventListener("mousemove", (ev) => {
        if (!dragging) return;
        const dx = (ev.clientX - startX) / state.zoom;
        const dy = (ev.clientY - startY) / state.zoom;
        startX = ev.clientX;
        startY = ev.clientY;
        p.x += dx;
        p.y += dy;
        circle.setAttribute("cx", p.x);
        circle.setAttribute("cy", p.y);
        text.setAttribute("x", p.x);
        text.setAttribute("y", p.y + radius + 13);
        edgeElems.forEach((item) => item.updateLine());
      });

      window.addEventListener("mouseup", () => {
        dragging = false;
      });

      circle.addEventListener("click", () => {
        const relEdges = edges.filter((e) => e.head === node.id || e.tail === node.id);
        el.inspectorBox.classList.remove("hidden");
        el.inspectorBox.innerHTML = `
          <strong>实体：</strong>${escapeHtml(node.label)}（${node.role === "seed" ? "Seed 种子实体" : `${node.hop}-Hop 扩展`} · 关联边 ${relEdges.length} 条）
        `;
      });

      rootG.appendChild(g);
    });

    svg.onwheel = (ev) => {
      ev.preventDefault();
      const factor = ev.deltaY < 0 ? 1.1 : 0.9;
      state.zoom = Math.max(0.5, Math.min(2.4, state.zoom * factor));
      applyTransform();
    };
  }

  function renderSingleResult(data) {
    el.emptyState.classList.add("hidden");
    el.compareWikiView.classList.add("hidden");
    el.compareView.classList.add("hidden");
    el.singleView.classList.remove("hidden");

    const metrics = data.metrics || {};
    const graphAdded = (data.citations || []).filter((c) => c.retrieval_type === "graph_expansion").length;
    renderMetrics(el.metricsStrip, [
      { label: "端到端耗时", value: `${metrics.duration_ms ?? 0} ms` },
      { label: "种子 / 扩展实体", value: `${(data.seed_entities || []).length} / ${(data.expanded_entities || []).length}` },
      { label: "多跳路径 / 边", value: `${(data.expansion_paths || []).length} / ${(data.graph?.edges || []).length}` },
      { label: "证据片段 (图增补)", value: `${(data.citations || []).length} (+${graphAdded})` },
      { label: "Token 消耗", value: `${metrics.token_usage?.total ?? 0}` },
    ]);

    el.answerModeBadge.textContent =
      metrics.answer_mode === "llm" ? "LLM 生成式回答" : "Extractive 兜底回答";
    el.answerBody.innerHTML = formatAnswerHtml(data.answer);
    bindInlineCitations(el.answerBody);

    el.seedEntitiesRow.innerHTML = (data.seed_entities || []).length
      ? `<span class="muted-text">Seed 实体：</span>` +
        data.seed_entities.map((s) => `<span class="seed-pill">${escapeHtml(s)}</span>`).join("")
      : `<span class="muted-text">未识别到 Seed 实体</span>`;

    const paths = data.expansion_paths || [];
    el.pathsCount.textContent = String(paths.length);
    el.pathsList.innerHTML = paths.length
      ? paths
          .map((p) => {
            const steps = p.steps || [];
            const chainHtml = steps
              .map(
                (s, i) =>
                  `${i === 0 ? escapeHtml(s.head) : ""}<span class="path-rel">${escapeHtml(s.relation)} · ${Number(s.confidence || 0).toFixed(2)}</span>${escapeHtml(s.tail)}`
              )
              .join("");
            const ev = (steps[0] && (steps[0].evidence_text || steps[0].evidence_span)) || "";
            const cid = (steps[0] && steps[0].source_chunk_id) || "";
            return `
              <div class="path-item" data-chunk-id="${escapeHtml(cid)}">
                <div class="path-chain">[${p.hops || steps.length}-hop] ${chainHtml}</div>
                ${ev ? `<div class="path-evidence">${escapeHtml(ev)}</div>` : ""}
              </div>`;
          })
          .join("")
      : `<div class="muted-text">无多跳扩展路径。</div>`;

    el.pathsList.querySelectorAll(".path-item").forEach((item) => {
      item.addEventListener("click", () => highlightCitation(item.dataset.chunkId));
    });

    const citations = data.citations || [];
    el.citationsCount.textContent = String(citations.length);
    el.citationsList.innerHTML = citations
      .map((c) => {
        const isGraph = c.retrieval_type === "graph_expansion";
        return `
          <div class="citation-card" data-chunk-id="${escapeHtml(c.chunk_id)}">
            <div class="citation-head">
              <span class="citation-id">${escapeHtml(c.chunk_id)}</span>
              <span class="badge ${isGraph ? "badge-pass" : "badge-muted"}">
                ${isGraph ? "graph_expansion" : escapeHtml(c.retrieval_type || "bm25")}
              </span>
            </div>
            <div class="citation-text">${escapeHtml(c.text || "(无正文片段)")}</div>
          </div>`;
      })
      .join("");

    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    state.graphData = data.graph || { nodes: [], edges: [] };
    renderGraph(state.graphData);
  }

  function renderCompareResult(data) {
    el.emptyState.classList.add("hidden");
    el.compareWikiView.classList.add("hidden");
    el.singleView.classList.add("hidden");
    el.compareView.classList.remove("hidden");

    const diff = data.diff || {};
    const wg = data.with_graph || {};
    const ng = data.without_graph || {};

    el.diffJaccardBadge.textContent = `Jaccard 相似度: ${diff.context_chunks_jaccard ?? "-"}`;
    renderMetrics(el.diffMetricsGrid, [
      { label: "图谱新增证据块", value: `+${diff.graph_added_chunks_count ?? 0}` },
      { label: "仅 Graph 命中", value: (diff.only_in_graph || []).length },
      { label: "Graph 扩展路径", value: (wg.expansion_paths || []).length },
      { label: "耗时对比 (Graph / Baseline)", value: `${diff.graph_duration_ms ?? 0}ms / ${diff.no_graph_duration_ms ?? 0}ms` },
    ]);

    el.cmpGraphMeta.textContent = `${(wg.citations || []).length} citations · ${(wg.expanded_entities || []).length} entities`;
    el.cmpGraphAnswer.innerHTML = formatAnswerHtml(wg.answer);
    el.cmpGraphCitations.innerHTML = (wg.citations || [])
      .map((c) => {
        const isOnlyGraph = (diff.only_in_graph || []).includes(c.chunk_id);
        return `
          <div class="citation-card ${isOnlyGraph ? "highlighted" : ""}">
            <div class="citation-head">
              <span class="citation-id">${escapeHtml(c.chunk_id)}</span>
              <span class="badge ${isOnlyGraph ? "badge-pass" : "badge-muted"}">${isOnlyGraph ? "图谱新增" : escapeHtml(c.retrieval_type)}</span>
            </div>
            <div class="citation-text">${escapeHtml((c.text || "").slice(0, 260))}</div>
          </div>`;
      })
      .join("");

    el.cmpNographMeta.textContent = `${(ng.citations || []).length} citations · 0 paths`;
    el.cmpNographAnswer.innerHTML = formatAnswerHtml(ng.answer);
    el.cmpNographCitations.innerHTML = (ng.citations || [])
      .map(
        (c) => `
          <div class="citation-card">
            <div class="citation-head">
              <span class="citation-id">${escapeHtml(c.chunk_id)}</span>
              <span class="badge badge-muted">${escapeHtml(c.retrieval_type)}</span>
            </div>
            <div class="citation-text">${escapeHtml((c.text || "").slice(0, 260))}</div>
          </div>`
      )
      .join("");
  }

  async function inspectWikiPage(slug) {
    if (!slug) return;
    el.cwWikiInspector.classList.remove("hidden");
    el.cwWikiInspector.innerHTML = `<span class="muted-text">正在加载 Wiki 页面 <code>${escapeHtml(slug)}</code>...</span>`;
    try {
      const res = await requestTool(`/graph/v1/wiki/page/${encodeURIComponent(slug)}`, { headers: buildHeaders() });
      const page = await res.json().catch(() => ({}));
      if (!res.ok) {
        el.cwWikiInspector.innerHTML = `<span class="muted-text">加载失败 (${res.status}): ${escapeHtml(page.detail || "未授权或不存在")}</span>`;
        return;
      }
      el.cwWikiInspector.innerHTML = `
        <div><strong>${escapeHtml(page.title)}</strong> <code>[[${escapeHtml(page.slug)}]]</code> · <span class="badge badge-muted">${escapeHtml(page.type)} / ${escapeHtml(page.domain)}</span></div>
        <div class="muted-text">Sources: ${escapeHtml((page.sources || []).join(", "))} | Chunk Anchors: ${(page.chunk_ids || []).length}</div>
        <div class="wiki-preview-body">${escapeHtml(page.body || "")}</div>
      `;
    } catch (err) {
      el.cwWikiInspector.innerHTML = `<span class="muted-text">读取异常: ${escapeHtml(err.message)}</span>`;
    }
  }

  function renderCompareWikiResult(data) {
    el.emptyState.classList.add("hidden");
    el.singleView.classList.add("hidden");
    el.compareView.classList.add("hidden");
    el.compareWikiView.classList.remove("hidden");

    const diff = data.diff || {};
    const gr = data.graphrag || {};
    const wk = data.llm_wiki || {};
    const gMetrics = gr.metrics || {};
    const wMetrics = wk.metrics || {};

    el.wikiDiffJaccardBadge.textContent = `原文上下文 Jaccard: ${diff.context_chunks_jaccard ?? "-"} (共享 ${diff.shared_chunks_count ?? 0})`;
    renderMetrics(el.wikiDiffMetricsGrid, [
      { label: "MixedRAG 耗时", value: `${gMetrics.duration_ms ?? 0} ms` },
      { label: "LLM Wiki 耗时", value: `${wMetrics.duration_ms ?? 0} ms` },
      { label: "Token (Graph / Wiki)", value: `${gMetrics.token_usage?.total ?? 0} / ${wMetrics.token_usage?.total ?? 0}` },
      { label: "仅 Graph / 仅 Wiki 切片", value: `${(diff.only_in_graphrag || []).length} / ${(diff.only_in_llm_wiki || []).length}` },
    ]);

    el.wikiUnifiedTbody.innerHTML = (data.unified_comparison || [])
      .map((row) => {
        const d = Number(row.delta || 0);
        const isGood = row.lower_is_better ? d < 0 : d > 0;
        const sign = d > 0 ? `+${d}` : `${d}`;
        const cls = d === 0 ? "" : isGood ? "delta-good" : "delta-warn";
        return `
          <tr>
            <td>${escapeHtml(row.label)}</td>
            <td><code>${escapeHtml(row.graphrag)}</code></td>
            <td><code>${escapeHtml(row.llm_wiki)}</code></td>
            <td class="${cls}"><code>${escapeHtml(sign)}</code></td>
          </tr>`;
      })
      .join("");

    el.cwGraphMeta.textContent = `${gMetrics.duration_ms ?? 0} ms · ${gMetrics.token_usage?.total ?? 0} tokens · ${gMetrics.answer_mode || "-"}`;
    el.cwGraphEntities.innerHTML = (gr.seed_entities || []).length
      ? `<span class="muted-text">Seed 实体 (${(gr.seed_entities || []).length} -> 扩展 ${(gr.expanded_entities || []).length})：</span>` +
        (gr.seed_entities || []).map((s) => `<span class="seed-pill">${escapeHtml(s)}</span>`).join("")
      : `<span class="muted-text">未识别到 Seed 实体</span>`;
    el.cwGraphAnswer.innerHTML = formatAnswerHtml(gr.answer);
    bindInlineCitations(el.cwGraphAnswer);
    const onlyGraphSet = new Set(diff.only_in_graphrag || []);
    el.cwGraphCitesCount.textContent = String((gr.citations || []).length);
    el.cwGraphCitations.innerHTML = (gr.citations || [])
      .map((c) => {
        const isOnly = onlyGraphSet.has(c.chunk_id);
        return `
          <div class="citation-card ${isOnly ? "highlighted" : ""}" data-chunk-id="${escapeHtml(c.chunk_id)}">
            <div class="citation-head">
              <span class="citation-id">${escapeHtml(c.chunk_id)}</span>
              <span class="badge ${isOnly ? "badge-accent" : "badge-muted"}">${isOnly ? "仅 MixedRAG" : escapeHtml(c.retrieval_type)}</span>
            </div>
            <div class="citation-text">${escapeHtml((c.text || "").slice(0, 260))}</div>
          </div>`;
      })
      .join("");

    el.cwWikiMeta.textContent = `${wMetrics.duration_ms ?? 0} ms · ${wMetrics.token_usage?.total ?? 0} tokens · ${wMetrics.answer_mode || "-"}`;
    el.cwWikiInspector.classList.add("hidden");
    el.cwWikiPagesRow.innerHTML =
      `<span class="muted-text">命中 Wiki 页 (点击预览)：</span>` +
      ((wk.wiki_pages || [])
        .map((p) => `<button type="button" class="wiki-chip" data-wiki-slug="${escapeHtml(p.slug)}">[[${escapeHtml(p.slug)}]] · ${escapeHtml(p.type)}</button>`)
        .join("") || `<span class="muted-text">无</span>`);
    el.cwWikiPagesRow.querySelectorAll(".wiki-chip").forEach((btn) => {
      btn.addEventListener("click", () => inspectWikiPage(btn.dataset.wikiSlug));
    });
    el.cwWikiLinksRow.innerHTML =
      `<span class="muted-text">1-Hop 跳转链：</span>` +
      ((wk.followed_links || [])
        .map((edge) => `<span class="wiki-link-pill">${escapeHtml(edge)}</span>`)
        .join("") || `<span class="muted-text">无额外跳转</span>`);
    el.cwWikiAnswer.innerHTML = formatAnswerHtml(wk.answer);
    bindInlineCitations(el.cwWikiAnswer);
    const onlyWikiSet = new Set(diff.only_in_llm_wiki || []);
    el.cwWikiCitesCount.textContent = String((wk.citations || []).length);
    el.cwWikiCitations.innerHTML = (wk.citations || [])
      .map((c) => {
        const isOnly = onlyWikiSet.has(c.chunk_id);
        return `
          <div class="citation-card ${isOnly ? "highlighted" : ""}" data-chunk-id="${escapeHtml(c.chunk_id)}">
            <div class="citation-head">
              <span class="citation-id">${escapeHtml(c.chunk_id)}</span>
              <span class="badge ${isOnly ? "badge-pass" : "badge-muted"}">${isOnly ? "仅 Wiki 命中" : escapeHtml(c.retrieval_type)}</span>
            </div>
            <div class="citation-text">${escapeHtml((c.text || "").slice(0, 260))}</div>
          </div>`;
      })
      .join("");
  }

  async function runSubmit() {
    const question = el.questionInput.value.trim();
    if (!question) {
      showError("请输入问题后再提交。");
      return;
    }
    showError("");
    state.loading = true;
    el.submitBtn.disabled = true;
    el.submitBtn.textContent = "推理中...";

    try {
      let endpoint = "/graph/v1/query";
      let payload = {
        question,
        use_graph: el.useGraphCheckbox.checked,
        max_hops: Number(el.maxHopsSelect.value),
        top_k: 8,
      };
      if (state.mode === "compare_wiki") {
        endpoint = "/graph/v1/compare-wiki";
        payload = { question, max_hops: Number(el.maxHopsSelect.value), top_k: 8 };
      } else if (state.mode === "compare") {
        endpoint = "/graph/v1/compare";
        payload = { question, max_hops: Number(el.maxHopsSelect.value), top_k: 8 };
      }

      const res = await requestTool(endpoint, {
        method: "POST",
        headers: buildHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          res.status === 401
            ? "鉴权失败 (401)：请在右上角输入有效的 X-API-Key 并点击保存。"
            : res.status === 429
            ? `请求触发限流 (429)：${data.detail || "请稍后再试"}`
            : data.detail || `请求失败 (HTTP ${res.status})`;
        showError(msg);
        return;
      }
      if (state.mode === "compare_wiki") {
        renderCompareWikiResult(data);
      } else if (state.mode === "compare") {
        renderCompareResult(data);
      } else {
        renderSingleResult(data);
      }
    } catch (err) {
      showError(`网络或解析异常: ${err.message}`);
    } finally {
      state.loading = false;
      el.submitBtn.disabled = false;
      el.submitBtn.textContent = submitLabel(state.mode);
    }
  }

  el.apiKeyInput.value = state.apiKey;
  el.saveKeyBtn.addEventListener("click", () => {
    state.apiKey = el.apiKeyInput.value.trim();
    showError("");
    refreshReadyz();
  });

  el.statusPill.addEventListener("click", refreshReadyz);
  el.modeCompareWikiBtn.addEventListener("click", () => setMode("compare_wiki"));
  el.modeQueryBtn.addEventListener("click", () => setMode("query"));
  el.modeCompareBtn.addEventListener("click", () => setMode("compare"));

  el.togglePathsBtn.addEventListener("click", () => {
    state.pathsCollapsed = !state.pathsCollapsed;
    el.pathsList.classList.toggle("hidden", state.pathsCollapsed);
  });

  el.resetZoomBtn.addEventListener("click", () => {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    renderGraph(state.graphData);
  });

  el.queryForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    runSubmit();
  });

  renderPresets(DEFAULT_PRESETS);
  setMode("compare_wiki");
  refreshReadyz();
})();

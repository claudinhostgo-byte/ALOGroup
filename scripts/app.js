/*
 * Marketing ALO Group — levantamiento de iniciativas.
 *
 * Reemplaza el runtime del comp (`<x-dc>` + `sc-for` / `sc-if`) por render
 * en DOM plano. Las derivaciones (avance, conteos, dependencias, filtros)
 * son las mismas del comp; lo que cambia es que el estilo vive en
 * styles/app.css y aquí sólo viajan los valores dinámicos como custom
 * properties.
 *
 * Depende de scripts/data.js: P, EXTRAS, HITOS, flagOf, VOTES, STORE, W.
 */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- utils */

  var esc = function (v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  var el = function (id) { return document.getElementById(id); };

  /* ---------------------------------------------------------------- estado */

  var state = {
    open: {},
    votes: {},
    q: "",
    prio: "Todas",
    estado: "Todos",
    onlyDec: false,
    allOpen: false
  };

  function loadVotes() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) state.votes = JSON.parse(raw) || {};
    } catch (e) { /* navegador sin almacenamiento: la sesión sigue sin marcas */ }
  }

  function saveVotes() {
    try { localStorage.setItem(STORE, JSON.stringify(state.votes)); } catch (e) {}
  }

  /* ------------------------------------------------------- reglas de datos */

  // Par [texto, fondo] para la etiqueta de prioridad.
  function prioColors(p) {
    if (p === "Alta") return ["#121C23", "#FABB05"];
    if (p === "Media") return ["#FFFFFF", "#4C555C"];
    return ["#4C555C", "#E9EBEC"];
  }

  function stDot(st) {
    return st === "Completado" ? "#AEC300" : st === "En curso" ? "#FABB05" : "#B3B8BB";
  }

  // Avance = promedio del peso de estado de las subtareas; si no hay, el propio estado.
  function avance(p) {
    var subs = p.subs || [];
    if (!subs.length) return W[p.st] || 0;
    return subs.reduce(function (a, s) { return a + (W[s.st] || 0); }, 0) / subs.length;
  }

  function fact(k, v) { return v ? { k: k, v: v } : null; }

  var projects = P.map(function (p, i) {
    return Object.assign({}, p, { i: i });
  });

  var allTasks = [];
  P.forEach(function (p) {
    allTasks.push(p);
    (p.subs || []).forEach(function (x) { allTasks.push(x); });
  });

  /* ----------------------------------------------------- bloques estáticos */

  function renderStats() {
    var totalSubs = P.reduce(function (a, p) { return a + (p.subs || []).length; }, 0);
    var avg = projects.reduce(function (a, p) { return a + avance(p); }, 0) / projects.length;

    var stats = [
      { v: String(P.length), k: "Proyectos en el portafolio" },
      { v: String(totalSubs), k: "Subtareas levantadas" },
      { v: Math.round(avg * 100) + " %", k: "Avance promedio" },
      { v: "8", k: "Países cubiertos" }
    ];

    el("statgrid").innerHTML = stats.map(function (s) {
      return '<div class="stat">' +
        '<div class="stat__rule"></div>' +
        '<div class="stat__value">' + esc(s.v) + "</div>" +
        '<div class="stat__label">' + esc(s.k) + "</div>" +
      "</div>";
    }).join("");
  }

  function renderDecisions() {
    var decisions = [];
    allTasks.forEach(function (t) {
      if (t.dec && t.dec !== "No") {
        decisions.push({ n: t.n, pais: t.p, flag: flagOf(t.p), tipo: t.dec, next: t.next, wait: t.wait });
      }
    });
    // Tres definiciones que la gerencia debe resolver aunque no vengan marcadas
    // como decisión en la planilla de origen.
    ["Definir alcance del rediseño web",
     "Diseñar mecanismo simple de incentivo comercial",
     "Crear reporte mensual para gerencia"].forEach(function (name) {
      var t = allTasks.find(function (x) { return x.n === name; });
      if (t) decisions.push({ n: t.n, pais: t.p, flag: flagOf(t.p), tipo: t.dec || "Definición", next: t.next, wait: t.wait });
    });

    el("decisions").innerHTML = decisions.map(function (d) {
      return '<article class="decision">' +
        '<div class="decision__head">' +
          '<span class="tag tag--tipo">' + esc(d.tipo) + "</span>" +
          '<span class="flagline"><span class="flag" style="' + d.flag + '"></span>' + esc(d.pais) + "</span>" +
        "</div>" +
        '<h3 class="decision__title">' + esc(d.n) + "</h3>" +
        '<p class="decision__next">' + esc(d.next) + "</p>" +
        '<div class="decision__wait">' +
          '<span class="decision__wait-label">Esperando a</span>' +
          '<span class="decision__wait-value">' + esc(d.wait) + "</span>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  function barHTML(b) {
    return '<div class="bar">' +
      '<div class="bar__head">' +
        '<span class="bar__key">' + esc(b.k) + "</span>" +
        '<span class="bar__count">' + esc(b.txt) + "</span>" +
      "</div>" +
      '<div class="bar__track">' +
        '<div class="bar__fill" style="--bar-color:' + b.color + ";--bar-width:" + b.w + '"></div>' +
      "</div>" +
    "</div>";
  }

  function renderBars() {
    var cnt = { "Pendiente": 0, "En curso": 0, "Completado": 0 };
    var cp = { Alta: 0, Media: 0, Baja: 0 };
    allTasks.forEach(function (t) {
      if (cnt[t.st] !== undefined) cnt[t.st]++;
      if (t.pr && cp[t.pr] !== undefined) cp[t.pr]++;
    });

    var tot = allTasks.length;
    var estadoBars = [
      { k: "En curso", n: cnt["En curso"], color: "#FABB05" },
      { k: "Pendiente", n: cnt["Pendiente"], color: "#697177" },
      { k: "Completado", n: cnt["Completado"], color: "#AEC300" }
    ].map(function (b) {
      return Object.assign(b, { txt: b.n + " de " + tot, w: Math.round(b.n / tot * 100) + "%" });
    });

    var totP = cp.Alta + cp.Media + cp.Baja;
    var prioBars = [
      { k: "Alta", n: cp.Alta, color: "#DE4A13" },
      { k: "Media", n: cp.Media, color: "#FABB05" },
      { k: "Baja", n: cp.Baja, color: "#B3B8BB" }
    ].map(function (b) {
      return Object.assign(b, { txt: b.n + " de " + totP, w: Math.round(b.n / (totP || 1) * 100) + "%" });
    });

    el("estado-bars").innerHTML = estadoBars.map(barHTML).join("");
    el("prio-bars").innerHTML = prioBars.map(barHTML).join("");
  }

  // Agrupa el campo libre "esperando a" en las contrapartes reales del área.
  function normWait(w) {
    if (!w) return null;
    if (/Gerentes comerciales|Gerencia Comercial|Gerencia Argentina|Ventas Chile|Gerencia General|Gerencia|Jefaturas/i.test(w)) {
      if (/TI/i.test(w)) return "Gerencias comerciales + TI";
      return /General|Jefaturas|Gerencia$/i.test(w) ? "Gerencia General y jefaturas" : "Gerencias comerciales";
    }
    if (/TI/i.test(w)) return "TI";
    if (/Finanzas/i.test(w)) return "Finanzas";
    if (/RRHH/i.test(w)) return "RRHH";
    if (/Training/i.test(w)) return "Training";
    if (/Uruguay|Guillermoni/i.test(w)) return "Equipo Uruguay";
    if (/Paraguay|Gabriel|Derlis/i.test(w)) return "Equipo Paraguay";
    if (/Colombia|Luz/i.test(w)) return "Equipo Colombia";
    if (/Técnicos|Diseño|Comunicaciones|Daniella|Francisco|Isabel|Medio|Ejecutiva|Contact/i.test(w)) return "Equipos internos de Marketing y técnicos";
    return null;
  }

  function renderWaitRows() {
    var map = {};
    allTasks.forEach(function (t) {
      var k = normWait(t.wait);
      if (k) map[k] = (map[k] || 0) + 1;
    });

    var arr = Object.keys(map).map(function (k) { return { k: k, n: map[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var max = arr.length ? arr[0].n : 1;

    el("wait-rows").innerHTML = arr.map(function (w) {
      return '<div class="waitrow">' +
        '<span class="waitrow__key">' + esc(w.k) + "</span>" +
        '<div class="waitrow__meter">' +
          '<div class="waitrow__bar" style="--bar-width:' + Math.round(w.n / max * 120) + 'px"></div>' +
          '<span class="waitrow__count">' + w.n + "</span>" +
        "</div>" +
      "</div>";
    }).join("");
  }

  function renderScope() {
    var paises = ["Corporativo", "Chile", "Argentina", "Perú", "Colombia", "Panamá", "Paraguay", "Uruguay", "Ecuador"];
    el("scope").innerHTML = paises.map(function (k) {
      return '<span class="scope__item"><span class="flag" style="' + flagOf(k) + '"></span>' + esc(k) + "</span>";
    }).join("");
  }

  function renderExtras() {
    el("extras").innerHTML = EXTRAS.map(function (e) {
      var fg = e.st === "En curso" ? "#121C23" : "#697177";
      return '<div class="extra">' +
        '<div class="extra__head">' +
          '<span class="extra__pais"><span class="flag" style="' + flagOf(e.p) + '"></span>' + esc(e.p) + "</span>" +
          '<span class="extra__estado" style="--estado-fg:' + fg + '">' + esc(e.st) + "</span>" +
        "</div>" +
        '<span class="extra__name">' + esc(e.n) + "</span>" +
        '<span class="extra__obj">' + esc(e.obj) + "</span>" +
      "</div>";
    }).join("");
  }

  function renderHitos() {
    el("hitos").innerHTML = HITOS.map(function (h) {
      return '<div class="hito">' +
        '<span class="dot hito__dot"></span>' +
        '<div class="hito__body">' +
          '<span class="hito__name">' + esc(h.n) + "</span>" +
          '<span class="hito__obj">' + esc(h.obj) + "</span>" +
        "</div>" +
      "</div>";
    }).join("");
  }

  function renderAsks() {
    var asks = [
      { num: "01", t: "Resolver las siete decisiones abiertas", d: "Priorización de campañas segmentadas, validación del plan de Uruguay, alcance del diagnóstico web de Argentina, criterios de SLA, diccionario de KPI, incentivo comercial y alcance del rediseño web." },
      { num: "02", t: "Confirmar los insumos que dependen de los países", d: "Las gerencias comerciales concentran la mayor cantidad de tareas en espera: prioridades comerciales, banco multimedia, validación de fichas y datos de presupuesto." },
      { num: "03", t: "Clasificar el portafolio en esta sesión", d: "Marcar Ahora, Después o No va en los proyectos del portafolio para ajustar la capacidad del área al segundo semestre." }
    ];
    el("asks").innerHTML = asks.map(function (a) {
      return '<div class="ask">' +
        '<span class="ask__num">' + esc(a.num) + "</span>" +
        '<span class="ask__title">' + esc(a.t) + "</span>" +
        '<span class="ask__desc">' + esc(a.d) + "</span>" +
      "</div>";
    }).join("");
  }

  /* ------------------------------------------------- portafolio (dinámico) */

  function filterChips(id, options, key) {
    el(id).innerHTML = options.map(function (label) {
      var on = state[key] === label;
      return '<button type="button" class="chip" data-key="' + key + '" data-value="' + esc(label) + '" aria-pressed="' + on + '">' + esc(label) + "</button>";
    }).join("");
  }

  function matchesQuery(p, q) {
    if (!q) return true;
    var hay = [p.n, p.p, p.obj, p.resp, p.wait, p.sop]
      .concat((p.subs || []).map(function (x) { return [x.n, x.resp, x.wait, x.obj].join(" "); }))
      .join(" ").toLowerCase();
    return hay.indexOf(q) > -1;
  }

  function hasDecision(p) {
    return !!(p.dec && p.dec !== "No") || (p.subs || []).some(function (x) { return x.dec && x.dec !== "No"; });
  }

  function subHTML(x) {
    var pc = prioColors(x.pr || "—");
    var chips = [];
    if (x.sop) chips.push("Soporte: " + x.sop);
    if (x.rec) chips.push("Requiere: " + x.rec);
    if (x.rk) chips.push("Riesgo: " + x.rk);

    var facts = [
      fact("Responsable", x.resp),
      fact("Próxima acción", x.next),
      fact("Esperando a", x.wait),
      fact("KPI", x.kpi),
      fact("Ventana", x.dl),
      fact("Seguimiento", x.fu ? x.fu + " · por confirmar" : null),
      fact("Nota", x.com)
    ].filter(Boolean);

    return '<div class="sub">' +
      '<div class="sub__main">' +
        '<div class="sub__head">' +
          '<span class="dot dot--sm" style="background:' + stDot(x.st) + '"></span>' +
          '<span class="sub__name">' + esc(x.n) + "</span>" +
          '<span class="tag tag--prio tag--prio-sm" style="--prio-fg:' + pc[0] + ";--prio-bg:" + pc[1] + '">' + esc(x.pr || "Sin definir") + "</span>" +
          '<span class="sub__tag"><span class="flag flag--sm" style="' + flagOf(x.p) + '"></span>' + esc((x.st || "") + " · " + (x.p || "")) + "</span>" +
        "</div>" +
        '<span class="sub__obj">' + esc(x.obj || "") + "</span>" +
        (chips.length
          ? '<div class="chips">' + chips.map(function (c) { return '<span class="chips__item">' + esc(c) + "</span>"; }).join("") + "</div>"
          : "") +
      "</div>" +
      '<div class="sub__facts">' +
        facts.map(function (f) {
          return '<div class="sub__fact">' +
            '<span class="sub__fact-k">' + esc(f.k) + "</span>" +
            '<span class="sub__fact-v">' + esc(f.v) + "</span>" +
          "</div>";
        }).join("") +
      "</div>" +
    "</div>";
  }

  function detailHTML(p) {
    var facts = [
      fact("Objetivo", p.obj),
      fact("Área de soporte requerida", p.sop),
      fact("Recurso o apoyo necesario", p.rec),
      fact("Riesgo si no se ejecuta", p.rk),
      fact("KPI de éxito", p.kpi),
      fact("Responsable", p.resp),
      fact("Próxima acción", p.next),
      fact("Esperando a", p.wait),
      fact("Ventana clave", p.dl),
      fact("Seguimiento", p.fu ? p.fu + " · por confirmar" : null),
      fact("Nivel de bloqueo", p.blk),
      fact("Última actualización", p.upd)
    ].filter(Boolean);

    var subs = p.subs || [];

    return '<div class="detail" id="detail-' + p.i + '">' +
      '<div class="facts">' +
        facts.map(function (f) {
          return '<div class="fact">' +
            '<span class="fact__k">' + esc(f.k) + "</span>" +
            '<span class="fact__v">' + esc(f.v) + "</span>" +
          "</div>";
        }).join("") +
      "</div>" +
      (p.com
        ? '<div class="callout">' +
            '<span class="callout__k">Comentario ejecutivo</span>' +
            '<span class="callout__v">' + esc(p.com) + "</span>" +
          "</div>"
        : "") +
      (subs.length
        ? '<div class="subs">' +
            '<span class="subs__label">' + subs.length + " subtareas</span>" +
            '<div class="subs__list">' + subs.map(subHTML).join("") + "</div>" +
          "</div>"
        : "") +
    "</div>";
  }

  function rowHTML(p, idx) {
    var av = avance(p);
    var open = state.allOpen || !!state.open[p.i];
    var vote = state.votes[p.n] || null;
    var pc = prioColors(p.pr);
    var subCount = (p.subs || []).length;

    var rowRule = vote === "ahora" ? "#FABB05" : "transparent";
    var rowBg = vote === "nova" ? "#F5F6F7" : "#FFFFFF";
    var barColor = av >= 1 ? "#AEC300" : av > 0 ? "#FABB05" : "#D5D8DA";

    var votesHTML = VOTES.map(function (v) {
      var on = vote === v.k;
      var fg = v.k === "despues" ? "#121C23" : "#FFFFFF";
      return '<button type="button" class="vote" data-vote="' + v.k + '" data-project="' + esc(p.n) + '"' +
        ' aria-pressed="' + on + '" style="--vote-color:' + v.color + ";--vote-fg:" + fg + '">' + esc(v.label) + "</button>";
    }).join("");

    return '<article class="project" style="--row-rule:' + rowRule + ";--row-bg:" + rowBg + '">' +
      '<div class="project__summary" role="button" tabindex="0" data-toggle="' + p.i + '"' +
        ' aria-expanded="' + open + '" aria-controls="detail-' + p.i + '">' +
        '<div class="project__id">' +
          '<span class="project__num">' + String(idx + 1).padStart(2, "0") + "</span>" +
          '<div class="project__ident">' +
            '<div class="project__name-row">' +
              '<span class="project__name">' + esc(p.n) + "</span>" +
              '<span class="tag tag--prio" style="--prio-fg:' + pc[0] + ";--prio-bg:" + pc[1] + '">' + esc(p.pr) + "</span>" +
            "</div>" +
            '<span class="project__meta"><span class="flag" style="' + flagOf(p.p) + '"></span>' +
              esc(p.p + " · " + subCount + " subtareas · " + p.resp) + "</span>" +
            '<span class="project__estado">' + esc(p.st + (p.dl ? " · " + p.dl : "")) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="project__progress">' +
          '<span class="project__progress-label">' + Math.round(av * 100) + " % avance</span>" +
          '<div class="track">' +
            '<div class="track__fill" style="--bar-color:' + barColor + ";--bar-width:" + Math.max(2, Math.round(av * 100)) + '%"></div>' +
          "</div>" +
        "</div>" +
        '<div class="project__votes">' + votesHTML + "</div>" +
      "</div>" +
      (open ? detailHTML(p) : "") +
    "</article>";
  }

  function renderPortfolio() {
    var q = state.q.trim().toLowerCase();
    var rows = projects.filter(function (p) {
      return matchesQuery(p, q) &&
        (state.prio === "Todas" || p.pr === state.prio) &&
        (state.estado === "Todos" || p.st === state.estado) &&
        (!state.onlyDec || hasDecision(p));
    });

    el("portfolio").innerHTML = rows.length
      ? rows.map(rowHTML).join("")
      : '<p class="portfolio__empty">Ningún proyecto coincide con los filtros aplicados.</p>';

    el("result-label").textContent = rows.length + " de " + P.length + " proyectos en pantalla";

    el("vote-keys").innerHTML = VOTES.map(function (v) {
      var n = Object.keys(state.votes).filter(function (k) { return state.votes[k] === v.k; }).length;
      return '<span class="votekey">' +
        '<span class="votekey__swatch" style="background:' + v.color + '"></span>' +
        esc(v.label) + " · " + n +
      "</span>";
    }).join("");

    filterChips("prio-filters", ["Todas", "Alta", "Media"], "prio");
    filterChips("estado-filters", ["Todos", "En curso", "Pendiente"], "estado");

    var dec = el("toggle-decision");
    dec.setAttribute("aria-pressed", String(state.onlyDec));

    var all = el("toggle-all");
    all.setAttribute("aria-pressed", String(state.allOpen));
    all.textContent = state.allOpen ? "Cerrar todo" : "Abrir todo";
  }

  /* ------------------------------------------------------------- eventos */

  function toggleProject(i) {
    var wasOpen = state.allOpen || !!state.open[i];
    state.open = Object.assign({}, state.open);
    state.open[i] = !wasOpen;
    state.allOpen = false;
    renderPortfolio();
  }

  function castVote(project, key) {
    if (state.votes[project] === key) delete state.votes[project];
    else state.votes[project] = key;
    saveVotes();
    renderPortfolio();
  }

  function bindEvents() {
    el("q").addEventListener("input", function (e) {
      state.q = e.target.value;
      renderPortfolio();
    });

    ["prio-filters", "estado-filters"].forEach(function (id) {
      el(id).addEventListener("click", function (e) {
        var chip = e.target.closest(".chip");
        if (!chip) return;
        state[chip.dataset.key] = chip.dataset.value;
        renderPortfolio();
      });
    });

    el("toggle-decision").addEventListener("click", function () {
      state.onlyDec = !state.onlyDec;
      renderPortfolio();
    });

    el("toggle-all").addEventListener("click", function () {
      state.allOpen = !state.allOpen;
      state.open = {};
      renderPortfolio();
    });

    var portfolio = el("portfolio");

    portfolio.addEventListener("click", function (e) {
      var vote = e.target.closest(".vote");
      if (vote) {
        e.stopPropagation();
        castVote(vote.dataset.project, vote.dataset.vote);
        return;
      }
      var summary = e.target.closest(".project__summary");
      if (summary) toggleProject(Number(summary.dataset.toggle));
    });

    // La fila es un control con role="button": debe responder a Enter y espacio.
    portfolio.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var summary = e.target.closest(".project__summary");
      if (!summary || e.target.closest(".vote")) return;
      e.preventDefault();
      toggleProject(Number(summary.dataset.toggle));
    });
  }

  /* ---------------------------------------------------------------- inicio */

  loadVotes();
  renderStats();
  renderDecisions();
  renderBars();
  renderWaitRows();
  renderScope();
  renderExtras();
  renderHitos();
  renderAsks();
  renderPortfolio();
  bindEvents();
})();

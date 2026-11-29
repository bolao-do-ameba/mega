// =========================================================================
// ABAS DO MEMBRO — RESULTADO, PAGAR, JOGOS & CONCURSOS UNIFICADOS,
// RESUMO MENSAL, RANKINGS E PERFIL (COM BOLÕES QUE PARTICIPO)
// =========================================================================

function parseValorMembro_(val) {
  if (typeof parseNumeroBR === 'function') return parseNumeroBR(val);
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const limpo = String(val || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!limpo) return 0;
  if (limpo.includes(',')) {
    const num = parseFloat(limpo.replace(/\./g, '').replace(',', '.'));
    return isNaN(num) ? 0 : num;
  }
  const num = parseFloat(limpo);
  return isNaN(num) ? 0 : num;
}

function conferirListaJogos(jogos, resultadoObj) {
  const setSorteadas = resultadoObj
    ? new Set((resultadoObj.dezenas || []).map(d => String(d).padStart(2, '0')))
    : null;

  let senas = 0;
  let quinas = 0;
  let quadras = 0;
  let maxAcertos = 0;

  const itens = jogos.map(dezenasRaw => {
    const dezenas = dezenasRaw.map(n => String(n).padStart(2, '0'));
    let acertos = 0;
    const bolinhasHtml = dezenas.map(num => {
      const acertou = Boolean(setSorteadas && setSorteadas.has(num));
      if (acertou) acertos += 1;
      return `<span class="ball ball-sm ${acertou ? 'ball-hit' : ''}">${num}</span>`;
    }).join('');

    let rowClass = '';
    let badgeStatus = `<span class="badge badge-blue">Aguardando</span>`;

    if (setSorteadas) {
      if (acertos > maxAcertos) maxAcertos = acertos;
      if (acertos >= 6) {
        senas += 1;
        rowClass = 'jogo-row-sena';
        badgeStatus = `<span class="badge badge-gold">🎉 SENA (6)</span>`;
      } else if (acertos === 5) {
        quinas += 1;
        rowClass = 'jogo-row-quina';
        badgeStatus = `<span class="badge badge-green">🏆 QUINA (5)</span>`;
      } else if (acertos === 4) {
        quadras += 1;
        rowClass = 'jogo-row-quadra';
        badgeStatus = `<span class="badge badge-amber">🍀 QUADRA (4)</span>`;
      } else {
        badgeStatus = '';
      }
    }

    return { dezenas, acertos, bolinhasHtml, rowClass, badgeStatus };
  });

  return { itens, senas, quinas, quadras, maxAcertos, conferido: Boolean(setSorteadas) };
}

// =========================================================================
// BANNER ÚLTIMO RESULTADO + BUSCA MANUAL (ÚNICO OU INTERVALO)
// =========================================================================
function renderUltimoResultado() {
  const el = document.getElementById('conteudoUltimoResultado');
  if (!el) return;
  if (!state.resultados || state.resultados.length === 0) {
    el.innerHTML = `<span class="muted">Sem resultados ainda.</span>`;
    return;
  }

  const ult = state.resultados[0];
  const bolinhas = ult.dezenas.map(d => `<span class="ball">${d}</span>`).join('');
  const badgeStatus = ult.acumulou
    ? `<span class="badge badge-amber">ACUMULOU</span>`
    : `<span class="badge badge-green">GANHADOR NA SENA</span>`;
  const proxInfo = ult.valor_estimado_proximo > 0
    ? `Próximo (${ult.data_proximo || '-'}): <strong>${formatBRL(ult.valor_estimado_proximo)}</strong>`
    : '';

  const qtdHist = state.resultados.length;
  const histBadge = `<span class="muted" style="font-size:0.76rem;">Histórico: ${qtdHist} concurso${qtdHist > 1 ? 's' : ''}</span>`;

  el.innerHTML = `
    <div class="row-between">
      <div><strong>Concurso ${ult.concurso}</strong> <span class="muted">(${ult.data_apuracao || '-'})</span> ${badgeStatus}</div>
      <div class="toolbar-inline" style="gap:8px;">
        <span class="muted">${proxInfo}</span>
        ${histBadge}
      </div>
    </div>
    <div class="balls-wrap">${bolinhas}</div>
  `;
}

async function forcarBuscaResultado() {
  const btn = document.getElementById('btnBuscarMega');
  const concursoManual = document.getElementById('inputConcursoManual').value.trim();
  btn.disabled = true;
  btn.textContent = 'Buscando...';

  try {
    const res = await apiPost({
      action: 'buscarResultadoAgora',
      adminId: state.user.id_usuario,
      concurso: concursoManual
    });
    alert(res.message || 'Busca concluída.');
    if (res.success) {
      document.getElementById('inputConcursoManual').value = '';
      await carregarDashboard();
    }
  } catch (err) {
    alert('Erro ao buscar resultado: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔄 Buscar';
  }
}

function copiarPix() {
  if (!state.configPix.CHAVE_PIX) return;
  navigator.clipboard.writeText(state.configPix.CHAVE_PIX).then(() => {
    alert('Chave Pix copiada!');
  });
}

// =========================================================================
// ABA 1: MINHAS PENDÊNCIAS
// =========================================================================
function renderMinhasPendencias() {
  const container = document.getElementById('listaMinhasPendencias');
  if (!container || !state.user) return;

  const meuUid = String(state.user.id_usuario || '').trim();
  const minhas = state.participacoes.filter(p =>
    String(p.id_usuario || '').trim() === meuUid &&
    parseValorMembro_(p.valor_devido) > parseValorMembro_(p.valor_pago || 0)
  );

  if (minhas.length === 0) {
    container.innerHTML = `<div class="alert alert-ok">Tudo em dia! 🎉 Se quiser adiantar um valor para as próximas rodadas, toque em <strong>＋ Pagar / Crédito</strong> acima.</div>`;
    return;
  }

  container.innerHTML = minhas.map(p => {
    const rodada = state.rodadas.find(r => r.id_rodada === p.id_rodada);
    const saldo = Number((parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)).toFixed(2));
    const titulo = rodada
      ? (typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rodada) : rodada.descricao)
      : p.id_rodada;

    return `
      <div class="list-item row-between">
        <div>
          <strong>Rodada ${escapeHtml(titulo)}</strong>
          <div class="muted">Cota: ${String(p.fracao_cota).replace('.', ',')} • Devido: ${formatBRL(p.valor_devido)} • Pago: ${formatBRL(p.valor_pago || 0)}</div>
        </div>
        <div class="toolbar-inline">
          <span class="badge badge-red">Falta ${formatBRL(saldo)}</span>
          <button class="btn-primary btn-sm" onclick="abrirLeitor('${p.id_participacao}')">Pagar</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderMeusCreditos() {
  const banner = document.getElementById('meuCreditoBox');
  const valEl = document.getElementById('meuCreditoValor');
  const cardHist = document.getElementById('boxMeusCreditos');
  const listaEl = document.getElementById('listaMeusCreditos');
  if (!state.user) return;

  const meuUid = String(state.user.id_usuario || '').trim();
  const meusCreditos = (Array.isArray(state.creditos) ? state.creditos : []).filter(c =>
    String(c.id_usuario || '').trim() === meuUid
  );

  const saldoDisp = Number(state.meuCreditoDisponivel || 0);
  if (valEl) valEl.textContent = formatBRL(saldoDisp);
  if (banner) banner.classList.toggle('hidden', saldoDisp <= 0);

  if (!cardHist || !listaEl) return;
  if (meusCreditos.length === 0) {
    cardHist.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  cardHist.classList.remove('hidden');
  listaEl.innerHTML = meusCreditos.map(c => {
    const total = parseValorMembro_(c.valor_original);
    const disp = parseValorMembro_(c.valor_disponivel);
    const badge = disp > 0
      ? `<span class="badge badge-green">Disp. ${formatBRL(disp)}</span>`
      : `<span class="badge badge-blue">Usado</span>`;
    const link = String(c.link_comprovante || '').trim();
    const docHtml = link
      ? `<a href="${link}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`
      : '';
    const obs = String(c.observacao || '').trim();
    const metodo = String(c.metodo || 'MANUAL').toUpperCase();

    return `
      <div class="list-item row-between">
        <div>
          <strong>${formatBRL(total)}</strong> <span class="muted">(${escapeHtml(c.data_hora || '-')})</span>
          <div class="muted">${escapeHtml(obs || (metodo === 'OCR' ? 'Crédito via comprovante Pix' : 'Crédito cadastrado manualmente'))}</div>
        </div>
        <div class="toolbar-inline" style="gap:6px;">
          ${docHtml}
          ${badge}
        </div>
      </div>
    `;
  }).join('');
}

function irParaPagarParticipacao(idParticipacao) {
  trocarAba('tabPagar');
  setTimeout(() => abrirLeitor(idParticipacao), 80);
}

// =========================================================================
// ABA 2 (UNIFICADA): JOGOS POR CONCURSO + CONCURSOS & RATEIOS
// =========================================================================
function trocarVisaoJogosRodadas(visao, btnEl) {
  const modo = ['ambos', 'jogos', 'rodadas'].includes(visao) ? visao : 'ambos';
  state.visaoJogosRodadas = modo;

  document.querySelectorAll('#tabJogosRodadas .unified-top-bar .pill-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.visao === modo);
  });
  if (btnEl) btnEl.classList.add('active');

  document.getElementById('cardJogosConcursos')?.classList.toggle('hidden', modo === 'rodadas');
  document.getElementById('cardRodadas')?.classList.toggle('hidden', modo === 'jogos');
}

function alternarOrdemConcursos() {
  state.ordemConcursosDesc = true;
  renderJogosPorConcurso();
}

function toggleTodosConcursos(expandir) {
  document.querySelectorAll('#listaJogosPorConcurso details.concurso-accordion').forEach(d => {
    d.open = expandir;
  });
}

function obterMapaIdsGrupoPorRodada_() {
  const porChave = {};
  (state.rodadas || []).forEach(r => {
    const chave = typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + String(r.id_rodada || ''));
    if (!porChave[chave]) porChave[chave] = [];
    porChave[chave].push(String(r.id_rodada));
  });

  const mapa = {};
  Object.values(porChave).forEach(ids => {
    const joined = ids.join(',');
    ids.forEach(id => { mapa[id] = joined; });
  });
  return mapa;
}

function renderJogosPorConcurso() {
  const container = document.getElementById('listaJogosPorConcurso');
  if (!container) return;

  const isAdmin = usuarioEhAdminNoBolao();
  const mapaIdsGrupo = obterMapaIdsGrupoPorRodada_();
  const grupos = {};

  state.rodadas.forEach(r => {
    const jogos = Array.isArray(r.jogos) ? r.jogos : [];
    if (jogos.length === 0) return;

    const concursosDaRodada = obterConcursosDaRodadaLocal(r);
    const alvos = concursosDaRodada.length > 0 ? concursosDaRodada : ['__SEM_CONCURSO__'];
    const idsGrupo = mapaIdsGrupo[String(r.id_rodada)] || String(r.id_rodada);

    alvos.forEach(conc => {
      if (!grupos[conc]) {
        grupos[conc] = {
          concurso: conc,
          num: conc === '__SEM_CONCURSO__' ? -1 : parseInt(conc, 10) || 0,
          itens: []
        };
      }
      jogos.forEach(dezenas => {
        grupos[conc].itens.push({
          idRodada: r.id_rodada,
          idsGrupo,
          dezenas: dezenas.map(n => String(n).padStart(2, '0'))
        });
      });
    });
  });

  const listaGrupos = Object.values(grupos);
  if (listaGrupos.length === 0) {
    container.innerHTML = `<p class="muted">Nenhum jogo cadastrado.</p>`;
    return;
  }

  // Sempre em ordem decrescente (concurso mais recente no topo)
  listaGrupos.sort((a, b) => {
    if (a.concurso === '__SEM_CONCURSO__') return 1;
    if (b.concurso === '__SEM_CONCURSO__') return -1;
    return b.num - a.num;
  });

  container.innerHTML = listaGrupos.map((g, gIdx) => {
    const ehValido = g.concurso !== '__SEM_CONCURSO__';
    const resultado = ehValido
      ? state.resultados.find(res => String(res.concurso).trim() === g.concurso)
      : null;

    const conf = conferirListaJogos(g.itens.map(i => i.dezenas), resultado);

    const linhasHtml = conf.itens.map((c, idx) => {
      const meta = g.itens[idx];
      const badgeStatus = ehValido ? c.badgeStatus : '';
      const btnEditJogo = isAdmin
        ? `<button type="button" class="btn-secondary icon-action-btn" title="Editar rodada e jogos" onclick="abrirModalEditarRodada('${escapeHtml(meta.idsGrupo)}')">✏️</button>`
        : '';

      const direitaHtml = (badgeStatus || btnEditJogo)
        ? `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">${badgeStatus}${btnEditJogo}</div>`
        : '';

      return `
        <div class="jogo-row ${c.rowClass}">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="muted" style="min-width:44px; font-weight:700;">#${idx + 1}</span>
            ${c.bolinhasHtml}
          </div>
          ${direitaHtml}
        </div>
      `;
    }).join('');

    const badgesPremio = [];
    if (conf.senas > 0) badgesPremio.push(`<span class="badge badge-gold">🎉 ${conf.senas} SENA</span>`);
    if (conf.quinas > 0) badgesPremio.push(`<span class="badge badge-green">🏆 ${conf.quinas} QUINA</span>`);
    if (conf.quadras > 0) badgesPremio.push(`<span class="badge badge-amber">🍀 ${conf.quadras} QUADRA</span>`);
    if (!conf.conferido) {
      badgesPremio.push(`<span class="badge badge-blue">${ehValido ? 'Aguardando' : 'Sem nº'}</span>`);
    }

    const tituloConcurso = ehValido ? `Concurso ${g.concurso}` : 'Sem concurso';
    const btnEditResConc = (isAdmin && ehValido)
      ? `<button type="button" class="btn-secondary icon-action-btn" onclick="abrirModalEditarResultado('${escapeHtml(g.concurso)}')">${resultado ? '✏️ Editar resultado' : '➕ Lançar resultado'}</button>`
      : '';

    const subResultado = resultado
      ? `
        <div style="margin:10px 0;">
          <div class="row-between" style="margin-bottom:6px;">
            <span class="muted">Sorteio ${resultado.concurso} (${resultado.data_apuracao || '-'})</span>
            ${btnEditResConc}
          </div>
          <div class="balls-wrap" style="margin:0;">
            ${resultado.dezenas.map(d => `<span class="ball" style="width:32px; height:32px; font-size:0.84rem;">${d}</span>`).join('')}
          </div>
        </div>
      `
      : `
        <div class="row-between" style="margin:10px 0;">
          <span class="muted">${ehValido ? `Aguardando concurso ${g.concurso}.` : 'Sem concurso vinculado.'}</span>
          ${btnEditResConc}
        </div>
      `;

    return `
      <details class="concurso-accordion" ${gIdx === 0 ? 'open' : ''}>
        <summary>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="concurso-chevron">▸</span>
            <strong>${tituloConcurso}</strong>
            <span class="muted">(${g.itens.length} jogo${g.itens.length > 1 ? 's' : ''})</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${badgesPremio.join('')}
          </div>
        </summary>
        <div class="concurso-body">
          ${subResultado}
          ${linhasHtml}
        </div>
      </details>
    `;
  }).join('');
}

function agruparRodadasPorIntervalo_() {
  const ordem = [];
  const mapa = {};

  (state.rodadas || []).forEach(r => {
    const chave = typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + String(r.id_rodada || ''));

    if (!mapa[chave]) {
      const concursos = obterConcursosDaRodadaLocal(r);
      const titulo = typeof obterTituloPadraoRodada_ === 'function'
        ? obterTituloPadraoRodada_(r)
        : String(r.descricao || r.id_rodada || 'Rodada');
      const nums = concursos.map(c => parseInt(c, 10)).filter(n => !isNaN(n));
      const maxConc = nums.length > 0 ? Math.max(...nums) : -1;
      const minConc = nums.length > 0 ? Math.min(...nums) : -1;

      mapa[chave] = {
        chave,
        titulo,
        concursos,
        maxConc,
        minConc,
        data_bilhete: r.data_bilhete || '',
        valor_total: 0,
        jogos: [],
        rodadas: [],
        idsRodadas: [],
        principalId: r.id_rodada
      };
      ordem.push(mapa[chave]);
    }

    const g = mapa[chave];
    g.rodadas.push(r);
    g.idsRodadas.push(String(r.id_rodada));
    g.valor_total = Number((g.valor_total + parseValorMembro_(r.valor_total)).toFixed(2));
    if (!g.data_bilhete && r.data_bilhete) g.data_bilhete = r.data_bilhete;

    const jogosR = Array.isArray(r.jogos) ? r.jogos : [];
    jogosR.forEach(j => g.jogos.push(j));
  });

  // Sempre ordem decrescente (intervalo de concursos mais recente no topo)
  ordem.sort((a, b) => (b.maxConc - a.maxConc) || (b.minConc - a.minConc));
  return ordem;
}

function montarBlocoJogosConferencia(rodadaOuGrupo) {
  const jogos = Array.isArray(rodadaOuGrupo.jogos) ? rodadaOuGrupo.jogos : [];
  if (jogos.length === 0) {
    return '<div class="muted">Sem dezenas cadastradas nesta rodada.</div>';
  }

  const concursos = Array.isArray(rodadaOuGrupo.concursos) && rodadaOuGrupo.concursos.length > 0
    ? rodadaOuGrupo.concursos
    : obterConcursosDaRodadaLocal(rodadaOuGrupo);

  const resultadosDaRodada = concursos
    .map(c => state.resultados.find(res => String(res.concurso).trim() === String(c).trim()))
    .filter(Boolean)
    .sort((a, b) => (parseInt(b.concurso, 10) || 0) - (parseInt(a.concurso, 10) || 0));

  if (resultadosDaRodada.length === 0) {
    const conf = conferirListaJogos(jogos, null);
    return conf.itens.map((c, idx) => `
      <div class="jogo-row">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="muted" style="min-width:48px;">Jogo ${idx + 1}</span>
          ${c.bolinhasHtml}
        </div>
        <div><span class="badge badge-blue">Aguardando</span></div>
      </div>
    `).join('');
  }

  const blocosPorConcurso = resultadosDaRodada.map((res, rIdx) => {
    const conf = conferirListaJogos(jogos, res);
    const linhas = conf.itens.map((c, idx) => `
      <div class="jogo-row ${c.rowClass}">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="muted" style="min-width:48px;">Jogo ${idx + 1}</span>
          ${c.bolinhasHtml}
        </div>
        ${c.badgeStatus ? `<div>${c.badgeStatus}</div>` : ''}
      </div>
    `).join('');

    const bolinhasResultado = (Array.isArray(res.dezenas) ? res.dezenas : [])
      .map(d => `<span class="ball" style="width:32px; height:32px; font-size:0.84rem;">${d}</span>`)
      .join('');

    return `
      <div style="margin-top:${rIdx === 0 ? '0' : '14px'};">
        <div class="muted" style="margin-bottom:6px;">
          Concurso <strong>${res.concurso}</strong> (${res.data_apuracao || '-'})
        </div>
        <div class="balls-wrap" style="margin:0 0 8px;">
          ${bolinhasResultado}
        </div>
        ${linhas}
      </div>
    `;
  }).join('');

  const pendentes = concursos
    .filter(c => !resultadosDaRodada.some(r => String(r.concurso).trim() === String(c).trim()))
    .sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0));
  const avisoPendentes = pendentes.length > 0
    ? `<div class="muted" style="margin-top:8px;">Aguardando sorteio: ${pendentes.join(', ')}</div>`
    : '';

  return `${blocosPorConcurso}${avisoPendentes}`;
}

function renderRodadas() {
  const container = document.getElementById('listaRodadas');
  if (!container) return;
  if (state.rodadas.length === 0) {
    container.innerHTML = `<p class="muted">Nenhuma rodada cadastrada.</p>`;
    return;
  }

  const isAdmin = usuarioEhAdminNoBolao();
  const grupos = agruparRodadasPorIntervalo_();

  container.innerHTML = grupos.map((g, gIdx) => {
    const tagDataBilhete = g.data_bilhete ? `<span class="badge badge-green">📅 ${escapeHtml(g.data_bilhete)}</span>` : '';
    const blocoJogos = montarBlocoJogosConferencia(g);

    const idsSet = new Set(g.idsRodadas);
    const parts = state.participacoes.filter(p => idsSet.has(String(p.id_rodada)));
    const pendentesCount = parts.filter(p => (parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago)) > 0).length;
    const idsParam = escapeHtml(g.idsRodadas.join(','));

    const botoesRodadaAdmin = isAdmin
      ? `<div class="toolbar-inline" style="gap:6px;" onclick="event.stopPropagation()">
          <button type="button" class="btn-secondary icon-action-btn" onclick="event.preventDefault(); event.stopPropagation(); abrirModalPagamentosRodada('${idsParam}')">💳${pendentesCount > 0 ? ` ${pendentesCount}` : ''}</button>
          <button type="button" class="btn-secondary icon-action-btn" title="Editar rodada" onclick="event.preventDefault(); event.stopPropagation(); abrirModalEditarRodada('${idsParam}')">✏️</button>
          <button type="button" class="btn-danger icon-action-btn" title="Excluir rodada" onclick="event.preventDefault(); event.stopPropagation(); excluirRodadaAdmin('${idsParam}')" aria-label="Excluir rodada">🗑️</button>
        </div>`
      : '';

    return `
      <details class="concurso-accordion" ${gIdx === 0 ? 'open' : ''}>
        <summary>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="concurso-chevron">▸</span>
            <strong>${escapeHtml(g.titulo)}</strong>
            ${tagDataBilhete}
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="badge-gasto-rodada">${formatBRL(g.valor_total)}</span>
            ${botoesRodadaAdmin}
          </div>
        </summary>
        <div class="concurso-body">
          ${blocoJogos}
        </div>
      </details>
    `;
  }).join('');
}

async function baixaManualAdmin(idParticipacao, idUsuario, saldo) {
  if (!confirm(`Confirmar baixa manual de ${formatBRL(saldo)}?`)) return;
  try {
    const res = await apiPost({
      action: 'registrarPagamento',
      id_participacao: idParticipacao,
      id_usuario: idUsuario,
      id_transacao: '',
      valor_pago: saldo,
      metodo: 'MANUAL'
    });
    alert(res.message);
    if (res.success) {
      await carregarDashboard();
      if (typeof atualizarModalPagamentosRodadaSeAberto === 'function') {
        atualizarModalPagamentosRodadaSeAberto();
      }
    }
  } catch (err) {
    alert('Erro na baixa manual: ' + err.message);
  }
}

// =========================================================================
// ABA 3: RESUMO MENSAL & RANKINGS
// =========================================================================
function formatarLabelCurtoMes_(key, fallbackLabel) {
  const m = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return fallbackLabel || 'Sem data';
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = parseInt(m[2], 10) - 1;
  if (idx < 0 || idx > 11) return fallbackLabel || key;
  return `${nomes[idx]}/${m[1].slice(-2)}`;
}

function calcularDadosResumoPivot_() {
  const mapaRodadaMes = {};
  const mesesMap = {};

  const garantirMes_ = infoMes => {
    const k = infoMes && infoMes.key ? infoMes.key : '0000-00';
    const lbl = infoMes && infoMes.label ? infoMes.label : 'Sem data';
    if (!mesesMap[k]) {
      mesesMap[k] = {
        key: k,
        label: lbl,
        shortLabel: formatarLabelCurtoMes_(k, lbl),
        totalConsumo: 0,
        totalPago: 0,
        totalDeve: 0,
        totalDepositoMes: 0
      };
    }
    return mesesMap[k];
  };

  (state.rodadas || []).forEach(r => {
    const infoMes = extrairChaveMes(r.data_bilhete || r.data_criacao);
    mapaRodadaMes[r.id_rodada] = infoMes;
    garantirMes_(infoMes);
  });

  const membrosMap = {};
  const garantirMembro_ = (uid, nomeFallback, cotaFallback = null) => {
    const id = String(uid || '').trim();
    if (!id) return null;
    if (!membrosMap[id]) {
      membrosMap[id] = {
        id_usuario: id,
        nome: nomeFallback || id,
        cota_padrao: cotaFallback,
        meses: {},
        totalConsumo: 0,
        totalPago: 0,
        totalDeve: 0,
        creditoDisponivel: 0,
        creditoOriginal: 0,
        totalDepositado: 0
      };
    }
    return membrosMap[id];
  };

  (state.usuarios || []).forEach(u => {
    const cota = u.cota_padrao !== undefined && u.cota_padrao !== '' ? Number(u.cota_padrao) : null;
    garantirMembro_(u.id_usuario, u.nome || u.id_usuario, cota);
  });

  (state.participacoes || []).forEach(p => {
    const mObj = garantirMembro_(p.id_usuario, p.nome_usuario || p.id_usuario, null);
    if (!mObj) return;
    const devido = parseValorMembro_(p.valor_devido);
    const pago = parseValorMembro_(p.valor_pago);
    const saldo = Math.max(0, Number((devido - pago).toFixed(2)));

    const infoMes = mapaRodadaMes[p.id_rodada] || { key: '0000-00', label: 'Sem data' };
    const mesObj = garantirMes_(infoMes);

    if (!mObj.meses[infoMes.key]) {
      mObj.meses[infoMes.key] = { consumo: 0, pago: 0, deve: 0, deposito: 0 };
    }

    const cel = mObj.meses[infoMes.key];
    cel.consumo = Number((cel.consumo + devido).toFixed(2));
    cel.pago = Number((cel.pago + pago).toFixed(2));
    cel.deve = Number((cel.deve + saldo).toFixed(2));

    mObj.totalConsumo = Number((mObj.totalConsumo + devido).toFixed(2));
    mObj.totalPago = Number((mObj.totalPago + pago).toFixed(2));
    mObj.totalDeve = Number((mObj.totalDeve + saldo).toFixed(2));

    mesObj.totalConsumo = Number((mesObj.totalConsumo + devido).toFixed(2));
    mesObj.totalPago = Number((mesObj.totalPago + pago).toFixed(2));
    mesObj.totalDeve = Number((mesObj.totalDeve + saldo).toFixed(2));
  });

  // Integra créditos / depósitos antecipados (sem contagem dupla com participacoes.valor_pago)
  (Array.isArray(state.creditos) ? state.creditos : []).forEach(c => {
    const mObj = garantirMembro_(c.id_usuario, c.nome_usuario || c.id_usuario, null);
    if (!mObj) return;
    const orig = parseValorMembro_(c.valor_original);
    const disp = parseValorMembro_(c.valor_disponivel);

    mObj.creditoOriginal = Number((mObj.creditoOriginal + orig).toFixed(2));
    mObj.creditoDisponivel = Number((mObj.creditoDisponivel + disp).toFixed(2));

    if (disp > 0) {
      const infoMesCred = extrairChaveMes(c.data_hora);
      const mesCred = garantirMes_(infoMesCred);
      if (!mObj.meses[infoMesCred.key]) {
        mObj.meses[infoMesCred.key] = { consumo: 0, pago: 0, deve: 0, deposito: 0 };
      }
      mObj.meses[infoMesCred.key].deposito = Number((mObj.meses[infoMesCred.key].deposito + disp).toFixed(2));
      mesCred.totalDepositoMes = Number((mesCred.totalDepositoMes + disp).toFixed(2));
    }
  });

  Object.values(membrosMap).forEach(m => {
    // Total efetivamente depositado no caixa = tudo que já quitou cotas + crédito livre disponível
    m.totalDepositado = Number((m.totalPago + m.creditoDisponivel).toFixed(2));
  });

  // Ordem cronológica crescente da esquerda para a direita (mês mais recente ao lado da coluna Depósito/Total)
  const meses = Object.values(mesesMap).sort((a, b) => {
    if (a.key === '0000-00') return -1;
    if (b.key === '0000-00') return 1;
    return a.key.localeCompare(b.key);
  });

  const membros = Object.values(membrosMap).sort((a, b) =>
    (b.totalDeve - a.totalDeve) ||
    (b.totalDepositado - a.totalDepositado) ||
    (b.totalConsumo - a.totalConsumo) ||
    String(a.nome).localeCompare(String(b.nome))
  );

  let geralConsumo = 0;
  let geralPago = 0;
  let geralDeve = 0;
  let geralCreditoDisp = 0;
  let geralDepositado = 0;
  membros.forEach(m => {
    geralConsumo = Number((geralConsumo + m.totalConsumo).toFixed(2));
    geralPago = Number((geralPago + m.totalPago).toFixed(2));
    geralDeve = Number((geralDeve + m.totalDeve).toFixed(2));
    geralCreditoDisp = Number((geralCreditoDisp + m.creditoDisponivel).toFixed(2));
    geralDepositado = Number((geralDepositado + m.totalDepositado).toFixed(2));
  });

  return { meses, membros, geralConsumo, geralPago, geralDeve, geralCreditoDisp, geralDepositado };
}

// Mantido como no-op para compatibilidade com chamadas legadas
function popularFiltroMesesResumo() {}

function renderResumoDepositos_(geralDepositado, geralCreditoDisp) {
  const card = document.getElementById('cardResumoDepositos');
  const badge = document.getElementById('resumoDepositosTotalBadge');
  const listaEl = document.getElementById('listaResumoDepositos');
  if (!card || !listaEl) return;

  const itens = [];

  // 1. Créditos / depósitos antecipados de todos os membros do bolão
  (Array.isArray(state.creditos) ? state.creditos : []).forEach(c => {
    const orig = parseValorMembro_(c.valor_original);
    const disp = parseValorMembro_(c.valor_disponivel);
    if (orig <= 0) return;
    const metodo = String(c.metodo || 'MANUAL_USUARIO').toUpperCase();
    const origemLabel = metodo === 'OCR' ? 'Comprovante' : 'Manual';
    const statusBadge = disp > 0
      ? `<span class="badge badge-green">Créd. ${formatBRL(disp)}</span>`
      : `<span class="badge badge-blue">Usado</span>`;
    const link = String(c.link_comprovante || '').trim();
    const docHtml = link
      ? `<a href="${link}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`
      : '';
    const obs = String(c.observacao || '').trim();

    itens.push({
      tipo: 'CREDITO',
      nome: c.nome_usuario || c.id_usuario || 'Participante',
      valor: orig,
      data: c.data_hora || '-',
      subtitulo: obs || `Depósito / Crédito (${origemLabel})`,
      badge: statusBadge,
      docHtml
    });
  });

  // 2. Pagamentos registrados diretamente nas participações
  (Array.isArray(state.participacoes) ? state.participacoes : []).forEach(p => {
    const pago = parseValorMembro_(p.valor_pago);
    if (pago <= 0) return;
    const rodada = (state.rodadas || []).find(r => String(r.id_rodada) === String(p.id_rodada));
    const tituloRodada = rodada
      ? (typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rodada) : rodada.descricao)
      : p.id_rodada;
    const links = Array.isArray(p.links_comprovantes) ? p.links_comprovantes : [];
    const docHtml = links
      .map(url => `<a href="${url}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`)
      .join('');
    const saldo = Math.max(0, Number((parseValorMembro_(p.valor_devido) - pago).toFixed(2)));
    const statusBadge = saldo <= 0
      ? `<span class="badge badge-green">Pago</span>`
      : `<span class="badge badge-amber">Parcial</span>`;

    itens.push({
      tipo: 'PAGAMENTO',
      nome: p.nome_usuario || p.id_usuario || 'Participante',
      valor: pago,
      data: p.data_pagamento || (rodada ? (rodada.data_bilhete || rodada.data_criacao) : '-'),
      subtitulo: `Pagamento • Rodada ${tituloRodada}`,
      badge: statusBadge,
      docHtml
    });
  });

  if (badge) {
    badge.textContent = geralCreditoDisp > 0
      ? `${formatBRL(geralDepositado)} • Créd. ${formatBRL(geralCreditoDisp)}`
      : formatBRL(geralDepositado);
  }

  if (itens.length === 0) {
    card.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  card.classList.remove('hidden');
  listaEl.innerHTML = `<div style="max-height:340px; overflow-y:auto;">` + itens.map(item => `
    <div class="list-item row-between">
      <div style="min-width:0; flex:1;">
        <strong>${escapeHtml(item.nome)}</strong>
        <span class="pivot-deposito-val" style="margin-left:6px;">${formatBRL(item.valor)}</span>
        <div class="muted">${escapeHtml(item.subtitulo)} • ${escapeHtml(item.data)}</div>
      </div>
      <div class="toolbar-inline" style="gap:6px;">
        ${item.docHtml}
        ${item.badge}
      </div>
    </div>
  `).join('') + `</div>`;
}

function renderResumoMensal() {
  const thead = document.getElementById('tabelaResumoHead');
  const tbody = document.getElementById('tabelaResumoBody');
  const tfoot = document.getElementById('tabelaResumoFoot');
  const kpiEl = document.getElementById('resumoKpiStrip');
  const periodoEl = document.getElementById('resumoPeriodoLabel');
  if (!tbody || !kpiEl) return;

  const {
    meses,
    membros,
    geralConsumo,
    geralPago,
    geralDeve,
    geralCreditoDisp,
    geralDepositado
  } = calcularDadosResumoPivot_();

  if (periodoEl) {
    const txtMeses = meses.length > 0 ? `${meses.length} mês${meses.length > 1 ? 'es' : ''}` : 'Sem meses';
    const txtMembros = `${membros.length} membro${membros.length === 1 ? '' : 's'}`;
    periodoEl.textContent = `${txtMeses} • ${txtMembros}`;
  }

  kpiEl.innerHTML = `
    <div class="kpi-box">
      <div class="kpi-label">Total Gasto</div>
      <div class="kpi-value">${formatBRL(geralConsumo)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Total Depositado</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(geralDepositado)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Crédito em Caixa</div>
      <div class="kpi-value" style="color:#38bdf8;">${formatBRL(geralCreditoDisp)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Em Aberto</div>
      <div class="kpi-value" style="color:${geralDeve > 0 ? '#f87171' : '#34d399'};">${formatBRL(geralDeve)}</div>
    </div>
  `;

  if (thead) {
    thead.innerHTML = `
      <tr>
        <th class="col-membro">Membro</th>
        ${meses.map(m => `<th title="${escapeHtml(m.label)}">${escapeHtml(m.shortLabel)}</th>`).join('')}
        <th class="col-deposito">Depósito</th>
        <th class="col-total">Total</th>
      </tr>
    `;
  }

  if (membros.length === 0) {
    const colSpan = meses.length + 3;
    tbody.innerHTML = `<tr><td colspan="${colSpan}" class="muted" style="text-align:left;">Nenhum membro encontrado neste bolão.</td></tr>`;
    if (tfoot) tfoot.innerHTML = '';
    renderResumoDepositos_(geralDepositado, geralCreditoDisp);
    return;
  }

  tbody.innerHTML = membros.map(u => {
    const cotaTag = (u.cota_padrao !== null && !isNaN(u.cota_padrao))
      ? `<span class="pivot-cota-tag">(${String(u.cota_padrao).replace('.', ',')}c)</span>`
      : '';

    const celulasMes = meses.map(m => {
      const cel = u.meses[m.key];
      if (!cel || (cel.consumo <= 0 && (cel.deposito || 0) <= 0)) {
        return `<td class="pivot-cell-zero">—</td>`;
      }
      if (cel.consumo > 0) {
        const sub = cel.deve > 0
          ? `<span class="pivot-cell-sub pivot-cell-deve">Deve ${formatBRL(cel.deve)}</span>`
          : `<span class="pivot-cell-sub pivot-cell-pago">Pago</span>`;
        return `<td>${formatBRL(cel.consumo)}${sub}</td>`;
      }
      return `<td><span class="pivot-deposito-val">${formatBRL(cel.deposito)}</span><span class="pivot-cell-sub pivot-cell-cred">Depósito</span></td>`;
    }).join('');

    let celDeposito;
    if (u.totalDepositado > 0) {
      const subDep = u.creditoDisponivel > 0
        ? `<span class="pivot-cell-sub pivot-cell-cred">Créd. ${formatBRL(u.creditoDisponivel)}</span>`
        : `<span class="pivot-cell-sub pivot-cell-pago">Pago</span>`;
      celDeposito = `<td class="col-deposito"><span class="pivot-deposito-val">${formatBRL(u.totalDepositado)}</span>${subDep}</td>`;
    } else {
      celDeposito = `<td class="col-deposito pivot-cell-zero">—</td>`;
    }

    let subTotal;
    if (u.totalDeve > 0) {
      subTotal = `<span class="pivot-cell-sub pivot-cell-deve">Deve ${formatBRL(u.totalDeve)}</span>`;
    } else if (u.creditoDisponivel > 0) {
      subTotal = `<span class="pivot-cell-sub pivot-cell-cred">Créd. ${formatBRL(u.creditoDisponivel)}</span>`;
    } else if (u.totalConsumo > 0) {
      subTotal = `<span class="pivot-cell-sub pivot-cell-pago">Em dia</span>`;
    } else {
      subTotal = `<span class="pivot-cell-sub pivot-cell-zero">—</span>`;
    }

    return `
      <tr>
        <td class="col-membro" title="${escapeHtml(u.nome)}"><strong>${escapeHtml(u.nome)}</strong>${cotaTag}</td>
        ${celulasMes}
        ${celDeposito}
        <td class="col-total">${formatBRL(u.totalConsumo)}${subTotal}</td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    const footMeses = meses.map(m => {
      if (m.totalConsumo > 0) {
        const sub = m.totalDeve > 0
          ? `<span class="pivot-cell-sub pivot-cell-deve">Deve ${formatBRL(m.totalDeve)}</span>`
          : '';
        return `<td>${formatBRL(m.totalConsumo)}${sub}</td>`;
      }
      if (m.totalDepositoMes > 0) {
        return `<td><span class="pivot-deposito-val">${formatBRL(m.totalDepositoMes)}</span><span class="pivot-cell-sub pivot-cell-cred">Depósito</span></td>`;
      }
      return `<td class="pivot-cell-zero">—</td>`;
    }).join('');

    const subDepGeral = geralCreditoDisp > 0
      ? `<span class="pivot-cell-sub pivot-cell-cred">Créd. ${formatBRL(geralCreditoDisp)}</span>`
      : '';

    const subGeral = geralDeve > 0
      ? `<span class="pivot-cell-sub pivot-cell-deve">Deve ${formatBRL(geralDeve)}</span>`
      : `<span class="pivot-cell-sub pivot-cell-pago">Quitado</span>`;

    tfoot.innerHTML = `
      <tr>
        <td class="col-membro">Total Geral</td>
        ${footMeses}
        <td class="col-deposito">${formatBRL(geralDepositado)}${subDepGeral}</td>
        <td class="col-total">${formatBRL(geralConsumo)}${subGeral}</td>
      </tr>
    `;
  }

  renderResumoDepositos_(geralDepositado, geralCreditoDisp);

  // Posiciona a rolagem horizontal no final (meses mais recentes + Depósito ao lado da coluna fixa Total)
  const scrollWrap = tbody.closest('.table-pivot-scroll');
  if (scrollWrap && scrollWrap.scrollWidth > scrollWrap.clientWidth) {
    setTimeout(() => { scrollWrap.scrollLeft = scrollWrap.scrollWidth; }, 20);
  }
}

function obterDevedoresAtuaisConsolidados() {
  if (Array.isArray(state.participacoes) && state.participacoes.length > 0) {
    const nomesPorUid = {};
    (state.usuarios || []).forEach(u => {
      const uid = String(u.id_usuario || '').trim();
      if (uid) nomesPorUid[uid] = u.nome || uid;
    });
    (state.devedoresAtuais || []).forEach(d => {
      const uid = String(d.id_usuario || '').trim();
      if (uid && !nomesPorUid[uid]) nomesPorUid[uid] = d.nome || uid;
    });

    const mapa = {};
    state.participacoes.forEach(p => {
      const uid = String(p.id_usuario || '').trim();
      if (!uid) return;
      const devido = parseValorMembro_(p.valor_devido);
      const pago = parseValorMembro_(p.valor_pago);
      const saldo = Math.max(0, Number((devido - pago).toFixed(2)));
      if (saldo <= 0) return;

      if (!mapa[uid]) {
        mapa[uid] = {
          id_usuario: uid,
          nome: nomesPorUid[uid] || p.nome_usuario || uid,
          divida_atual: 0,
          rodadas_pendentes: 0
        };
      }
      mapa[uid].divida_atual = Number((mapa[uid].divida_atual + saldo).toFixed(2));
      mapa[uid].rodadas_pendentes += 1;
    });

    const consolidados = Object.values(mapa).sort((a, b) => b.divida_atual - a.divida_atual);
    state.devedoresAtuais = consolidados;
    return consolidados;
  }

  return Array.isArray(state.devedoresAtuais) ? state.devedoresAtuais : [];
}

function obterRankingHistoricoConsolidado() {
  if (Array.isArray(state.participacoes) && state.participacoes.length > 0) {
    const nomesPorUid = {};
    (state.usuarios || []).forEach(u => {
      const uid = String(u.id_usuario || '').trim();
      if (uid) nomesPorUid[uid] = u.nome || uid;
    });
    (state.rankingHistorico || []).forEach(d => {
      const uid = String(d.id_usuario || '').trim();
      if (uid && !nomesPorUid[uid]) nomesPorUid[uid] = d.nome || uid;
    });

    const mapa = {};
    state.participacoes.forEach(p => {
      const uid = String(p.id_usuario || '').trim();
      if (!uid) return;
      const devido = parseValorMembro_(p.valor_devido);
      if (devido <= 0) return;

      if (!mapa[uid]) {
        mapa[uid] = {
          id_usuario: uid,
          nome: nomesPorUid[uid] || p.nome_usuario || uid,
          historico_dividas_geradas: 0
        };
      }
      mapa[uid].historico_dividas_geradas = Number((mapa[uid].historico_dividas_geradas + devido).toFixed(2));
    });

    const consolidados = Object.values(mapa).sort((a, b) => b.historico_dividas_geradas - a.historico_dividas_geradas);
    state.rankingHistorico = consolidados;
    return consolidados;
  }

  return Array.isArray(state.rankingHistorico) ? state.rankingHistorico : [];
}

function renderRankings() {
  const elAtual = document.getElementById('rankingAtual');
  const elHist = document.getElementById('rankingHistorico');
  const btnCobrar = document.getElementById('btnCobrarDevedoresPush');
  const fbCobrar = document.getElementById('feedbackCobrarDevedores');
  if (!elAtual || !elHist) return;

  const devedores = obterDevedoresAtuaisConsolidados();
  const historico = obterRankingHistoricoConsolidado();

  const temDevedores = devedores.length > 0;
  const mostrarBtnCobrar = usuarioEhAdminNoBolao() && temDevedores;
  if (btnCobrar) btnCobrar.classList.toggle('hidden', !mostrarBtnCobrar);
  if (fbCobrar && !temDevedores) fbCobrar.innerHTML = '';

  if (!temDevedores) {
    elAtual.innerHTML = `<div class="alert alert-ok">Ninguém devendo! 🎉</div>`;
  } else {
    elAtual.innerHTML = devedores.map((d, i) => `
      <div class="list-item row-between">
        <div>
          <strong>#${i + 1} ${escapeHtml(d.nome)}</strong>
          <div class="muted">${d.rodadas_pendentes} concurso(s)</div>
        </div>
        <span class="badge badge-red">${formatBRL(d.divida_atual)}</span>
      </div>
    `).join('');
  }

  if (historico.length === 0) {
    elHist.innerHTML = `<p class="muted">Sem registros.</p>`;
  } else {
    elHist.innerHTML = historico.map((d, i) => `
      <div class="list-item row-between">
        <div><strong>#${i + 1} ${escapeHtml(d.nome)}</strong></div>
        <span class="badge badge-blue">${formatBRL(d.historico_dividas_geradas)}</span>
      </div>
    `).join('');
  }
}

async function enviarPushTodosDevedores() {
  if (!usuarioEhAdminNoBolao()) return;

  const devedores = obterDevedoresAtuaisConsolidados();
  const total = devedores.length;
  if (total === 0) {
    showMsg('feedbackCobrarDevedores', 'Não há participantes devendo neste bolão.', 'ok');
    return;
  }

  const bolao = obterBolaoAtivoLocal();
  const nomeBolao = (bolao && bolao.nome) || 'este bolão';
  if (!confirm(`Enviar notificação Push de cobrança para todos os ${total} devedor(es) de "${nomeBolao}"?`)) {
    return;
  }

  const btn = document.getElementById('btnCobrarDevedoresPush');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enviando...';
  }
  const fb = document.getElementById('feedbackCobrarDevedores');
  if (fb) fb.innerHTML = '';

  try {
    const res = await apiPost({
      action: 'notificarDevedoresAgora',
      bolao_id: state.bolaoId
    });
    if (res.success) {
      showMsg('feedbackCobrarDevedores', `✅ ${escapeHtml(res.message || 'Notificações enviadas!')}`, 'ok');
    } else {
      showMsg('feedbackCobrarDevedores', `❌ ${escapeHtml(res.message || 'Não foi possível enviar as notificações.')}`, 'err');
    }
  } catch (err) {
    showMsg('feedbackCobrarDevedores', `Erro ao enviar notificações: ${escapeHtml(err.message || err)}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔔 Cobrar Todos';
    }
  }
}

// =========================================================================
// ABA 4: PERFIL — BOLÕES QUE PARTICIPO + MINHA CONTA + PERFIL
// =========================================================================
function renderMeusBoloesPerfil() {
  const alvo = document.getElementById('listaMeusBoloesPerfil');
  if (!alvo) return;

  const lista = (state.boloes || []).filter(b =>
    String(b.status_membro || '').toUpperCase() !== 'REMOVIDO'
  );

  if (lista.length === 0) {
    alvo.innerHTML = '<div class="muted">Você ainda não participa de nenhum bolão.</div>';
    return;
  }

  alvo.innerHTML = lista.map(b => {
    const idEnc = encodeURIComponent(String(b.bolao_id || ''));
    const cor = normalizarHexCor6(b.cor_tema, '#10b981');
    const statusMembro = String(b.status_membro || '').toUpperCase();
    const statusBolao = String(b.status || 'ATIVO').toUpperCase();
    const isAtivo = String(b.bolao_id) === String(state.bolaoId);
    const tipoLabel = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO' ? 'Comemorativo' : 'Frequente';
    const papelLabel = statusMembro === 'APROVADO'
      ? (String(b.papel || '').toLowerCase() === 'admin_bolao' ? 'Admin' : 'Membro')
      : statusMembro;

    let acaoHtml = '';
    if (statusMembro === 'APROVADO') {
      acaoHtml = isAtivo
        ? `<span class="badge badge-green">ATUAL</span>`
        : `<button type="button" class="btn-primary btn-sm" onclick="trocarBolaoAtivo('${idEnc}', true)">Abrir</button>`;
    } else if (statusMembro === 'PENDENTE') {
      acaoHtml = `<button type="button" class="btn-warning btn-sm" onclick="abrirPendenteDoCarrossel('${idEnc}')">Pendente</button>`;
    } else {
      acaoHtml = `<span class="badge badge-red">${escapeHtml(statusMembro)}</span>`;
    }

    const badgeStatusBolao = statusBolao !== 'ATIVO'
      ? ` <span class="badge badge-blue">${escapeHtml(statusBolao)}</span>`
      : '';

    return `
      <div class="bolao-perfil-card ${isAtivo ? 'active' : ''}" style="--card-accent:${escapeHtml(cor)}">
        <div style="min-width:0; flex:1;">
          <strong>🍀 ${escapeHtml(b.nome)}</strong>${badgeStatusBolao}
          <div class="muted">${tipoLabel} • ${escapeHtml(papelLabel)}</div>
        </div>
        <div>${acaoHtml}</div>
      </div>
    `;
  }).join('');
}

function trocarFiltroMinhasTransferencias(filtro, btnEl) {
  state.filtroMinhasTransferencias = filtro;
  document.querySelectorAll('#cardMinhasTransferencias .pill-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderMinhasTransferencias();
}

function renderMinhasTransferencias() {
  const kpiEl = document.getElementById('meuResumoFinanceiro');
  const tbody = document.getElementById('tabelaMinhasTransferenciasBody');
  const statusBadge = document.getElementById('meuStatusGeralBadge');
  if (!kpiEl || !tbody || !state.user) return;

  const meuUid = String(state.user.id_usuario || '').trim();
  const todasMinhas = state.participacoes.filter(p => String(p.id_usuario || '').trim() === meuUid);

  let totalDevido = 0, totalPago = 0, totalSaldo = 0, totalDocs = 0;

  todasMinhas.forEach(p => {
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));
    totalDevido += dev;
    totalPago += pag;
    totalSaldo += sal;
    if (Array.isArray(p.links_comprovantes)) totalDocs += p.links_comprovantes.length;
  });

  if (totalSaldo <= 0) {
    statusBadge.className = 'badge badge-green';
    statusBadge.textContent = 'EM DIA';
  } else if (totalPago > 0) {
    statusBadge.className = 'badge badge-amber';
    statusBadge.textContent = 'PARCIAL';
  } else {
    statusBadge.className = 'badge badge-red';
    statusBadge.textContent = 'PENDENTE';
  }

  kpiEl.innerHTML = `
    <div class="kpi-box">
      <div class="kpi-label">Total Cotas</div>
      <div class="kpi-value">${formatBRL(totalDevido)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Total Pago</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(totalPago)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Saldo Devedor</div>
      <div class="kpi-value" style="color:${totalSaldo > 0 ? '#f87171' : '#34d399'};">${formatBRL(totalSaldo)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Crédito</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(state.meuCreditoDisponivel || 0)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Comprovantes</div>
      <div class="kpi-value">${totalDocs}</div>
    </div>
  `;

  const filtradas = todasMinhas.filter(p => {
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));
    if (state.filtroMinhasTransferencias === 'pagas') return pag > 0;
    if (state.filtroMinhasTransferencias === 'pendentes') return sal > 0;
    return true;
  });

  if (filtradas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="muted">Nenhuma transferência encontrada.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtradas.map(p => {
    const rodada = state.rodadas.find(r => r.id_rodada === p.id_rodada);
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));

    const badge = sal <= 0
      ? `<span class="badge badge-green">PAGO</span>`
      : (pag > 0 ? `<span class="badge badge-amber">PARCIAL</span>` : `<span class="badge badge-red">PENDENTE</span>`);

    const links = Array.isArray(p.links_comprovantes) ? p.links_comprovantes : [];
    const docsHtml = links.length > 0
      ? links.map(url => `<a href="${url}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`).join('')
      : (sal > 0
          ? `<button class="btn-primary btn-sm" onclick="irParaPagarParticipacao('${p.id_participacao}')">Pagar</button>`
          : `<span class="muted">-</span>`);

    const dataExib = p.data_pagamento || (rodada ? (rodada.data_bilhete || rodada.data_criacao) : '-');
    const tituloRodada = rodada
      ? escapeHtml(typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rodada) : rodada.descricao)
      : p.id_rodada;

    return `
      <tr>
        <td><strong>${tituloRodada}</strong></td>
        <td class="muted">${escapeHtml(dataExib)}</td>
        <td>${formatBRL(dev)}</td>
        <td style="color:#34d399;">${formatBRL(pag)}</td>
        <td style="color:${sal > 0 ? '#f87171' : '#34d399'}; font-weight:700;">${formatBRL(sal)}</td>
        <td>${badge}</td>
        <td>${docsHtml}</td>
      </tr>
    `;
  }).join('');
}

function renderCadastroUsuarios() {
  const sel = document.getElementById('cadSelectUsuario');
  if (!sel || !state.user) return;
  const isAdmin = usuarioEhAdminNoBolao();

  let options = state.usuarios.map(u =>
    `<option value="${u.id_usuario}">${escapeHtml(u.nome)} (${u.id_usuario})</option>`
  ).join('');

  if (isAdmin) {
    options = `<option value="__NOVO__">+ Novo Usuário</option>` + options;
  }

  sel.innerHTML = options;
  sel.value = state.user.id_usuario;
  aoTrocarUsuarioCadastro();
}

function aoTrocarUsuarioCadastro() {
  const selVal = document.getElementById('cadSelectUsuario').value;
  const isAdmin = usuarioEhAdminNoBolao();
  const ehNovo = selVal === '__NOVO__';

  document.getElementById('camposCredenciaisAdmin').classList.toggle('hidden', !isAdmin);
  document.getElementById('cadNome').disabled = !isAdmin && !ehNovo;

  if (ehNovo) {
    document.getElementById('cadNome').value = '';
    document.getElementById('cadNomeComprovante').value = '';
    document.getElementById('cadTelefone').value = '';
    document.getElementById('cadSenha').value = '';
  } else {
    const u = state.usuarios.find(x => x.id_usuario === selVal);
    if (u) {
      document.getElementById('cadNome').value = u.nome || '';
      document.getElementById('cadNomeComprovante').value = u.nome_comprovante || u.nome || '';
      document.getElementById('cadTelefone').value = '';
      document.getElementById('cadSenha').value = '';
    }
  }
  document.getElementById('cadFeedback').innerHTML = '';
  atualizarSugestaoCadastro();
}

function atualizarSugestaoCadastro() {
  const nome = document.getElementById('cadNome').value.trim();
  const nomeComp = document.getElementById('cadNomeComprovante').value.trim();
  const box = document.getElementById('boxSugestaoCadastro');

  if (!nome) {
    box.classList.add('hidden');
    state.sugestaoCadastroAtual = '';
    return;
  }

  const sugerido = normalizarTexto(nome);
  const sim = calcularSimilaridade(nome, nomeComp || nome);
  state.sugestaoCadastroAtual = sugerido;

  box.classList.remove('hidden');
  box.innerHTML = `✨ <code>${escapeHtml(sugerido)}</code> • Similaridade: <strong>${Math.round(sim * 100)}%</strong>`;
}

function aplicarSugestaoCadastro() {
  if (!state.sugestaoCadastroAtual) return;
  document.getElementById('cadNomeComprovante').value = state.sugestaoCadastroAtual;
  atualizarSugestaoCadastro();
}

async function salvarUsuarioCadastro() {
  const selVal = document.getElementById('cadSelectUsuario').value;
  const ehNovo = selVal === '__NOVO__';
  const nome = document.getElementById('cadNome').value.trim();
  const nomeComprovante = document.getElementById('cadNomeComprovante').value.trim();
  const telefone = document.getElementById('cadTelefone').value.trim();
  const senha = document.getElementById('cadSenha').value.trim();

  if (ehNovo && (!nome || !telefone || !senha)) {
    showMsg('cadFeedback', 'Preencha nome, telefone e senha.', 'err');
    return;
  }

  try {
    const res = await apiPost({
      action: 'cadastrarUsuario',
      atorId: state.user.id_usuario,
      idUsuarioAlvo: ehNovo ? '' : selVal,
      nome,
      nomeComprovante: nomeComprovante || normalizarTexto(nome),
      telefone,
      senha
    });
    showMsg('cadFeedback', res.message, res.success ? 'ok' : 'err');
    if (res.success) await carregarDashboard();
  } catch (err) {
    showMsg('cadFeedback', err.message, 'err');
  }
}
bolao_gas_v13.js (abra no bloco de notas, copie tudo e cole no seu arquivo .gs do Google Apps Script)


bolao_gas_v13
const SHEET_NAMES = {
  USUARIOS: 'Usuarios',
  BOLOES: 'Boloes',
  MEMBROS_BOLAO: 'Membros_Bolao',
  RODADAS: 'Rodadas',
  PARTICIPACOES: 'Participacoes',
  COMPROVANTES: 'Comprovantes',
  RESULTADOS: 'Resultados',
  CREDITOS: 'Creditos'
};

const HEADERS_PLANILHA = {
  [SHEET_NAMES.USUARIOS]: [
    'id_usuario',
    'nome',
    'nome_comprovante',
    'telefone',
    'senha',
    'perfil',
    'ativo',
    'push_subscription',
    'super_admin'
  ],
  [SHEET_NAMES.BOLOES]: [
    'bolao_id',
    'nome',
    'tipo',
    'status',
    'cor_tema',
    'recebedor_nome',
    'chave_pix',
    'codigo_convite',
    'convite_ativo',
    'pasta_drive',
    'data_criacao'
  ],
  [SHEET_NAMES.MEMBROS_BOLAO]: [
    'id_vinculo',
    'bolao_id',
    'id_usuario',
    'telefone',
    'papel',
    'status_membro',
    'data_solicitacao',
    'data_aprovacao',
    'aprovado_por',
    'cota_padrao'
  ],
  [SHEET_NAMES.RODADAS]: [
    'id_rodada',
    'data_criacao',
    'descricao',
    'valor_total',
    'total_cotas',
    'valor_cota',
    'status',
    'concurso',
    'jogos_json',
    'bolao_id',
    'concurso_fim',
    'concursos_json',
    'data_bilhete'
  ],
  [SHEET_NAMES.PARTICIPACOES]: [
    'id_participacao',
    'id_rodada',
    'id_usuario',
    'nome_usuario',
    'fracao_cota',
    'valor_devido',
    'valor_pago',
    'status',
    'data_pagamento',
    'bolao_id'
  ],
  [SHEET_NAMES.COMPROVANTES]: [
    'id_transacao',
    'id_participacao',
    'id_usuario',
    'valor_validado',
    'data_hora',
    'metodo',
    'link_comprovante',
    'bolao_id'
  ],
  [SHEET_NAMES.RESULTADOS]: [
    'concurso',
    'data_apuracao',
    'dezenas',
    'acumulou',
    'valor_estimado_proximo',
    'data_proximo',
    'premiacoes_json',
    'notificado_push'
  ],
  [SHEET_NAMES.CREDITOS]: [
    'id_credito',
    'bolao_id',
    'id_usuario',
    'nome_usuario',
    'valor_original',
    'valor_disponivel',
    'data_hora',
    'metodo',
    'id_transacao',
    'link_comprovante',
    'observacao'
  ]
};

// CONFIGURAÇÕES PADRÃO (usadas na criação inicial do bolão padrão e nos disparos globais)
const CONFIG_BOLAO = {
  DEFAULT_BOLAO_ID: 'bolao_principal',
  DEFAULT_BOLAO_NOME: 'Bolão da Mega-Sena do Ameba',
  DEFAULT_BOLAO_COR: '#10b981',
  NOME_RECEBEDOR: 'MATHEUS ALMEIDA MORAES DE MELO',
  CHAVE_PIX: 'sua-chave-pix-aqui',
  URL_PORTAL: 'https://bolao-do-ameba.github.io/mega/',
  ONESIGNAL_APP_ID: '4a1947cf-09d3-4f97-a5db-6c68ed4a214a',
  ONESIGNAL_API_KEY: 'os_v2_app_jimuptyj2nhzpjo3nruo2srbjkbqvxjraoruzif6qvgecq6wv2dv4m7mhriml6734ngrt7mthaj7pwjyc5itp3uqge2gmzb7gamxo4a',
  PASTA_DRIVE_COMPROVANTES: 'Comprovantes_Bolao_Ameba',
  MAX_CONCURSOS_TEIMOSINHA: 50
};

// =========================================================================
// UTILITÁRIOS DE NORMALIZAÇÃO, CÓDIGOS E ESTRUTURA DE PLANILHA
// =========================================================================
function normalizarTelefone(tel) {
  let digits = String(tel || '').replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.indexOf('55') === 0) {
    digits = digits.substring(2);
  }
  return digits;
}

function gerarCodigoConvite(prefixo) {
  const base = normalizarTextoNome(prefixo || 'BOLAO').replace(/\s+/g, '').substring(0, 6) || 'BOLAO';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let sufixo = '';
  for (let i = 0; i < 4; i++) {
    sufixo += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${base}-${sufixo}`;
}

function normalizarTextoNome(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function calcularSimilaridadeNome(a, b) {
  const n1 = normalizarTextoNome(a);
  const n2 = normalizarTextoNome(b);
  if (!n1 || !n2) return 0;
  if (n1 === n2) return 1;

  const tokens1 = n1.split(' ');
  const tokens2 = n2.split(' ');
  const set2 = new Set(tokens2);
  const intersecao = tokens1.filter(t => set2.has(t)).length;
  const uniao = new Set([...tokens1, ...tokens2]).size;
  const jaccard = uniao > 0 ? intersecao / uniao : 0;

  const contido = n1.includes(n2) || n2.includes(n1) ? 0.25 : 0;
  return Math.min(1, Number((jaccard * 0.75 + contido).toFixed(2)));
}

function parseNumeroBRL_(valor) {
  if (typeof valor === 'number') return isNaN(valor) ? 0 : valor;
  const s = String(valor || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!s) return 0;
  if (s.indexOf(',') !== -1) {
    const num = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return isNaN(num) ? 0 : num;
  }
  const num = parseFloat(s);
  return isNaN(num) ? 0 : num;
}

function parseCotaPadrao_(valor, fallback) {
  const padrao = fallback === undefined ? 1 : fallback;
  if (valor === undefined || valor === null || String(valor).trim() === '') return padrao;
  const num = parseNumeroBRL_(valor);
  if (isNaN(num) || num < 0) return padrao;
  return Number(num.toFixed(2));
}

function inicializarPlanilha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(HEADERS_PLANILHA).forEach(nomeAba => {
    let sheet = ss.getSheetByName(nomeAba);
    if (!sheet) {
      sheet = ss.insertSheet(nomeAba);
    }

    const headersEsperados = HEADERS_PLANILHA[nomeAba];
    const ultimaColuna = headersEsperados.length;

    if (sheet.getMaxColumns() < ultimaColuna) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), ultimaColuna - sheet.getMaxColumns());
    }

    const linha1Atual = sheet.getRange(1, 1, 1, ultimaColuna).getValues()[0];
    const linha1Vazia = linha1Atual.every(celula => String(celula).trim() === '');

    if (linha1Vazia) {
      sheet.getRange(1, 1, 1, ultimaColuna).setValues([headersEsperados]);
      sheet.setFrozenRows(1);
    } else {
      headersEsperados.forEach((h, idx) => {
        if (String(linha1Atual[idx] || '').trim() === '') {
          sheet.getRange(1, idx + 1).setValue(h);
        }
      });
    }
  });
}

function obterOuCriarPastaComprovantes(nomePastaCustom) {
  const nomePasta = String(nomePastaCustom || CONFIG_BOLAO.PASTA_DRIVE_COMPROVANTES || 'Comprovantes_Bolao_Ameba').trim();
  const pastas = DriveApp.getFoldersByName(nomePasta);
  if (pastas.hasNext()) {
    return pastas.next();
  }
  return DriveApp.createFolder(nomePasta);
}

// =========================================================================
// UTILITÁRIOS DE BILHETE CAIXA (MULTI-CONCURSO / TEIMOSINHA / DATA / OCR)
// =========================================================================
function corrigirDigitosOcrToken_(str) {
  return String(str || '')
    .toUpperCase()
    .replace(/[OQØ]/g, '0')
    .replace(/[IL|!]/g, '1')
    .replace(/[^0-9]/g, '');
}

function normalizarDataBilhete_(dataRaw) {
  if (!dataRaw) return '';

  if (Object.prototype.toString.call(dataRaw) === '[object Date]' && !isNaN(dataRaw.getTime())) {
    return Utilities.formatDate(dataRaw, 'America/Sao_Paulo', 'dd/MM/yyyy');
  }

  const limpo = String(dataRaw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();

  if (!limpo) return '';

  const meses = {
    JAN: '01',
    FEV: '02', FEB: '02',
    MAR: '03',
    ABR: '04', APR: '04',
    MAI: '05', MAY: '05',
    JUN: '06',
    JUL: '07',
    AGO: '08', AUG: '08',
    SET: '09', SEP: '09',
    OUT: '10', OCT: '10',
    NOV: '11',
    DEZ: '12', DEC: '12'
  };

  const mCaixa = limpo.match(/\b([0-3OQØ][0-9OQØ]|[0-9])\s*[\/.-]?\s*(JAN|FEV|FEB|MAR|ABR|APR|MAI|MAY|JUN|JUL|AGO|AUG|SET|SEP|OUT|OCT|NOV|DEZ|DEC)\s*[\/.-]?\s*([12][0-9OQØ]{3})\b/);
  if (mCaixa) {
    const dia = parseInt(corrigirDigitosOcrToken_(mCaixa[1]), 10);
    const mes = meses[mCaixa[2]];
    const ano = parseInt(corrigirDigitosOcrToken_(mCaixa[3]), 10);
    if (dia >= 1 && dia <= 31 && mes && ano >= 2000 && ano <= 2100) {
      return `${String(dia).padStart(2, '0')}/${mes}/${ano}`;
    }
  }

  const mBR = limpo.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/);
  if (mBR) {
    const dia = parseInt(mBR[1], 10);
    const mes = parseInt(mBR[2], 10);
    const ano = parseInt(mBR[3], 10);
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2100) {
      return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
    }
  }

  const mISO = limpo.match(/\b(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/);
  if (mISO) {
    const ano = parseInt(mISO[1], 10);
    const mes = parseInt(mISO[2], 10);
    const dia = parseInt(mISO[3], 10);
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2100) {
      return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
    }
  }

  return '';
}

function expandirConcursos_(concursoInicioRaw, concursoFimRaw, concursosListaRaw) {
  const maxLimite = CONFIG_BOLAO.MAX_CONCURSOS_TEIMOSINHA || 50;

  if (Array.isArray(concursosListaRaw) && concursosListaRaw.length > 0) {
    const nums = [...new Set(
      concursosListaRaw
        .map(c => parseInt(String(c || '').replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n) && n > 0)
    )].sort((a, b) => a - b);

    if (nums.length > maxLimite) {
      return {
        ok: false,
        message: `Quantidade de concursos (${nums.length}) excede o limite máximo permitido (${maxLimite}).`
      };
    }

    if (nums.length > 0) {
      const lista = nums.map(n => String(n));
      const ini = lista[0];
      const fim = lista[lista.length - 1];
      return {
        ok: true,
        concursoInicio: ini,
        concursoFim: fim,
        concursos: lista,
        concursoDisplay: ini === fim ? ini : `${ini} a ${fim}`
      };
    }
  }

  let iniStr = String(concursoInicioRaw || '').trim();
  let fimStr = String(concursoFimRaw || '').trim();

  if (iniStr && !fimStr) {
    const iniNorm = iniStr
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
    const mFaixa = iniNorm.match(/(\d{3,5})\s*(?:ATE|A|-|–|\/)\s*(\d{3,5})/);
    if (mFaixa) {
      iniStr = mFaixa[1];
      fimStr = mFaixa[2];
    }
  }

  const iniDigits = iniStr.replace(/\D/g, '');
  const fimDigits = fimStr.replace(/\D/g, '');

  if (!iniDigits && !fimDigits) {
    return {
      ok: true,
      concursoInicio: '',
      concursoFim: '',
      concursos: [],
      concursoDisplay: ''
    };
  }

  const iniNum = parseInt(iniDigits || fimDigits, 10);
  const fimNum = parseInt(fimDigits || iniDigits, 10);

  if (isNaN(iniNum) || iniNum <= 0 || isNaN(fimNum) || fimNum <= 0) {
    return { ok: false, message: 'Número de concurso inválido.' };
  }

  if (fimNum < iniNum) {
    return {
      ok: false,
      message: `O concurso final (${fimNum}) não pode ser menor que o concurso inicial (${iniNum}).`
    };
  }

  const qtd = (fimNum - iniNum) + 1;
  if (qtd > maxLimite) {
    return {
      ok: false,
      message: `Intervalo de concursos muito grande (${iniNum} até ${fimNum} = ${qtd} concursos). Verifique os números informados.`
    };
  }

  const lista = [];
  for (let c = iniNum; c <= fimNum; c++) {
    lista.push(String(c));
  }

  return {
    ok: true,
    concursoInicio: String(iniNum),
    concursoFim: String(fimNum),
    concursos: lista,
    concursoDisplay: iniNum === fimNum ? String(iniNum) : `${iniNum} a ${fimNum}`
  };
}

function obterConcursosDaRodada_(rodadaRow) {
  const listaSalva = parseJsonSeguro(rodadaRow.concursos_json, null);
  const res = expandirConcursos_(
    rodadaRow.concurso,
    rodadaRow.concurso_fim,
    Array.isArray(listaSalva) && listaSalva.length > 0 ? listaSalva : null
  );

  if (res.ok) return res;

  const fallback = String(rodadaRow.concurso || '').replace(/\D/g, '');
  return {
    ok: true,
    concursoInicio: fallback,
    concursoFim: fallback,
    concursos: fallback ? [fallback] : [],
    concursoDisplay: fallback
  };
}

function rodadaContemConcurso_(rodadaRow, concursoAlvo) {
  const alvo = String(concursoAlvo || '').replace(/\D/g, '');
  if (!alvo) return false;
  const info = obterConcursosDaRodada_(rodadaRow);
  return info.concursos.indexOf(alvo) !== -1;
}

function extrairDataBilheteCaixa_(textoBruto) {
  const textoNorm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const mCaixa = textoNorm.match(/\b([0-3OQØ][0-9OQØ])\s*[\/.-]?\s*(JAN|FEV|FEB|MAR|ABR|APR|MAI|MAY|JUN|JUL|AGO|AUG|SET|SEP|OUT|OCT|NOV|DEZ|DEC)\s*[\/.-]?\s*([12][0-9OQØ]{3})\b/);
  if (mCaixa) {
    const raw = `${corrigirDigitosOcrToken_(mCaixa[1])}${mCaixa[2]}${corrigirDigitosOcrToken_(mCaixa[3])}`;
    const norm = normalizarDataBilhete_(raw);
    if (norm) return { data_bilhete: norm, data_bilhete_raw: raw };
  }

  const mBR = textoNorm.match(/\b(\d{2})[\/.-](\d{2})[\/.-](\d{4})\b/);
  if (mBR) {
    const norm = normalizarDataBilhete_(mBR[0]);
    if (norm) return { data_bilhete: norm, data_bilhete_raw: mBR[0] };
  }

  return { data_bilhete: '', data_bilhete_raw: '' };
}

function extrairConcursosBilheteCaixa_(textoBruto) {
  const textoNorm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const mFaixa = textoNorm.match(/CONC(?:URSO)?\.?\s*[:#-]?\s*([0-9OQØIL|]{3,5})\s*(?:AT[E3]|A|-|–|\/)\s*([0-9OQØIL|]{3,5})/);
  if (mFaixa) {
    const ini = corrigirDigitosOcrToken_(mFaixa[1]);
    const fim = corrigirDigitosOcrToken_(mFaixa[2]);
    const exp = expandirConcursos_(ini, fim);
    if (exp.ok) return exp;
  }

  const mUnico = textoNorm.match(/CONC(?:URSO)?\.?\s*[:#-]?\s*([0-9OQØIL|]{3,5})/);
  if (mUnico) {
    const ini = corrigirDigitosOcrToken_(mUnico[1]);
    const exp = expandirConcursos_(ini, ini);
    if (exp.ok) return exp;
  }

  const mAteFallback = textoNorm.match(/\b([0-9OQØ]{4})\s+AT[E3]\s+([0-9OQØ]{4})\b/);
  if (mAteFallback) {
    const ini = corrigirDigitosOcrToken_(mAteFallback[1]);
    const fim = corrigirDigitosOcrToken_(mAteFallback[2]);
    const exp = expandirConcursos_(ini, fim);
    if (exp.ok) return exp;
  }

  return {
    ok: true,
    concursoInicio: '',
    concursoFim: '',
    concursos: [],
    concursoDisplay: ''
  };
}

function extrairValorTotalBilheteCaixa_(textoBruto) {
  const linhas = String(textoBruto || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const ehLinhaPromocional = linhaNorm =>
    /\b(BILH|MILH|VALENDO|PREMIO|ESTIMAD|ACUMULAD|VIRADA)\b/.test(linhaNorm);

  const regexMoeda = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*|\d+)\s*[,.]\s*([0-9OQØ]{2})\b/g;

  for (let i = linhas.length - 1; i >= 0; i--) {
    const norm = linhas[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();

    if (ehLinhaPromocional(norm)) continue;
    if (!/\b(TOTAL|T0TAL|VALOR|VLR)\b/.test(norm)) continue;

    regexMoeda.lastIndex = 0;
    let ultimoVal = null;
    let m;
    while ((m = regexMoeda.exec(norm)) !== null) {
      const inteiro = m[1].replace(/\./g, '');
      const centavos = corrigirDigitosOcrToken_(m[2]);
      const v = parseFloat(`${inteiro}.${centavos}`);
      if (!isNaN(v) && v > 0) ultimoVal = v;
    }
    if (ultimoVal !== null) return Number(ultimoVal.toFixed(2));
  }

  const regexComRS = /R\$\s*(\d{1,3}(?:\.\d{3})*|\d+)\s*[,.]\s*([0-9OQØ]{2})\b/g;
  for (let i = linhas.length - 1; i >= 0; i--) {
    const norm = linhas[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();

    if (ehLinhaPromocional(norm)) continue;

    regexComRS.lastIndex = 0;
    let ultimoVal = null;
    let m;
    while ((m = regexComRS.exec(norm)) !== null) {
      const inteiro = m[1].replace(/\./g, '');
      const centavos = corrigirDigitosOcrToken_(m[2]);
      const v = parseFloat(`${inteiro}.${centavos}`);
      if (!isNaN(v) && v > 0) ultimoVal = v;
    }
    if (ultimoVal !== null) return Number(ultimoVal.toFixed(2));
  }

  return null;
}

function extrairJogosBilheteCaixa_(textoBruto) {
  const linhas = String(textoBruto || '')
    .split(/\r?\n/)
    .map(l => l.trim());

  const jogos = [];
  const vistos = new Set();

  const ehSeparador = l => !l || /^[-_=.~•·*\s]+$/.test(l);

  const ehMetadataOuPromo = norm => {
    if (/\b(MEGA|VIRADA|PARTIU|APOSTAR|BILH|MILH|VALENDO|CAIXA|LOTERIC|TERMINAL|HORA|CONC|TOTAL|T0TAL|VALOR|PREMIO|AUTENTIC)\b/.test(norm)) {
      return true;
    }
    if (/R\$\s*\d/.test(norm)) return true;
    if (/\d{2}:\d{2}/.test(norm)) return true;
    if (/\d{2}[\/.-]\d{2}[\/.-]\d{2,4}/.test(norm)) return true;
    if (/\b\d{1,2}\s*(JAN|FEV|FEB|MAR|ABR|APR|MAI|MAY|JUN|JUL|AGO|AUG|SET|SEP|OUT|OCT|NOV|DEZ|DEC)\s*\d{4}\b/.test(norm)) return true;
    if (/[A-Z0-9]{4,}-[A-Z0-9]{6,}/.test(norm)) return true;
    if (/\d{7,}/.test(norm)) return true;
    return false;
  };

  let blocoAtual = [];

  const fecharBlocoAtual = () => {
    if (blocoAtual.length >= 6 && blocoAtual.length <= 20) {
      const unicos = [...new Set(blocoAtual)].sort((a, b) => a - b);
      if (unicos.length >= 6 && unicos.length <= 20) {
        const formatado = unicos.map(n => String(n).padStart(2, '0'));
        const chave = formatado.join(' ');
        if (!vistos.has(chave)) {
          vistos.add(chave);
          jogos.push(formatado);
        }
      }
    }
    blocoAtual = [];
  };

  linhas.forEach(linhaOriginal => {
    if (ehSeparador(linhaOriginal)) {
      fecharBlocoAtual();
      return;
    }

    const norm = linhaOriginal
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();

    if (ehMetadataOuPromo(norm)) {
      fecharBlocoAtual();
      return;
    }

    const temPrefixoLetra = /^\s*(?:(?:JOGO|APOSTA)\s*)?[A-J]\s*[:.)\-]?\s+/.test(norm);
    const tratada = norm
      .replace(/^\s*(?:JOGO|APOSTA)\s*\d+\s*[:.)\-]\s*/i, ' ')
      .replace(/^\s*(?:JOGO|APOSTA)?\s*[A-J]\s*[:.)\-]?\s+(?=[0-6OQØIL|][0-9OQØIL|]\b)/i, ' ');

    const tokensBrutos = tratada
      .replace(/[^\w|]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    let tokensNumericos = [];
    tokensBrutos.forEach(tk => {
      if (/^[0-9OQØIL|]{1,2}$/.test(tk) && /\d/.test(tk)) {
        const limpo = corrigirDigitosOcrToken_(tk);
        if (limpo.length >= 1 && limpo.length <= 2) {
          tokensNumericos.push(limpo);
        }
      }
    });

    if (
      tokensNumericos.length >= 7 &&
      tokensNumericos[0].length === 1 &&
      tokensNumericos.slice(1).every(t => t.length === 2)
    ) {
      tokensNumericos = tokensNumericos.slice(1);
    }

    const dezenasLinha = tokensNumericos
      .map(t => parseInt(t, 10))
      .filter(n => !isNaN(n) && n >= 1 && n <= 60);

    if (dezenasLinha.length === 0) {
      fecharBlocoAtual();
      return;
    }

    if (temPrefixoLetra && blocoAtual.length > 0) {
      fecharBlocoAtual();
    }

    if (blocoAtual.length === 0) {
      blocoAtual = dezenasLinha;
    } else {
      const ultimoBloco = blocoAtual[blocoAtual.length - 1];
      const primeiroLinha = dezenasLinha[0];
      if (!temPrefixoLetra && primeiroLinha > ultimoBloco && (blocoAtual.length + dezenasLinha.length) <= 20) {
        blocoAtual = blocoAtual.concat(dezenasLinha);
      } else {
        fecharBlocoAtual();
        blocoAtual = dezenasLinha;
      }
    }
  });

  fecharBlocoAtual();
  return jogos;
}

function parsearTextoBilheteCaixa_(textoBruto) {
  const jogos = extrairJogosBilheteCaixa_(textoBruto);
  const infoConc = extrairConcursosBilheteCaixa_(textoBruto);
  const valorTotal = extrairValorTotalBilheteCaixa_(textoBruto);
  const infoData = extrairDataBilheteCaixa_(textoBruto);

  const avisos = [];
  if (jogos.length === 0) avisos.push('Nenhum jogo completo (6 a 20 dezenas) foi identificado no texto.');
  if (!infoConc.concursoInicio) avisos.push('Número do concurso não identificado.');
  if (valorTotal === null) avisos.push('Valor total do bilhete não identificado.');
  if (!infoData.data_bilhete) avisos.push('Data do bilhete não identificada.');

  return {
    success: true,
    jogos,
    total_jogos: jogos.length,
    concurso: infoConc.concursoInicio,
    concurso_inicio: infoConc.concursoInicio,
    concurso_fim: infoConc.concursoFim,
    concursos: infoConc.concursos,
    concurso_display: infoConc.concursoDisplay,
    qtd_concursos: infoConc.concursos.length,
    valor_total: valorTotal,
    data_bilhete: infoData.data_bilhete,
    data_bilhete_raw: infoData.data_bilhete_raw,
    avisos
  };
}

function handleParsearBilheteOCR({ texto_bruto }) {
  const texto = String(texto_bruto || '').trim();
  if (!texto) {
    return { success: false, message: 'Texto OCR vazio para análise do bilhete.' };
  }
  return parsearTextoBilheteCaixa_(texto);
}

// =========================================================================
// MIGRAÇÃO (IDEMPOTENTE)
// =========================================================================
function migrarCamposBilheteRodadas_() {
  const { sheet, headers, rows } = getSheetData(SHEET_NAMES.RODADAS);
  const idxConcFim = headers.indexOf('concurso_fim') + 1;
  const idxConcJson = headers.indexOf('concursos_json') + 1;
  const idxDataBilhete = headers.indexOf('data_bilhete') + 1;

  let rodadasAtualizadas = 0;

  rows.forEach(r => {
    if (!String(r.id_rodada || '').trim()) return;
    let alterou = false;

    const infoConc = obterConcursosDaRodada_(r);
    if (infoConc.concursos.length > 0) {
      if (idxConcFim > 0 && String(r.concurso_fim || '').trim() === '') {
        sheet.getRange(r._rowIndex, idxConcFim).setValue(infoConc.concursoFim);
        alterou = true;
      }
      if (idxConcJson > 0 && String(r.concursos_json || '').trim() === '') {
        sheet.getRange(r._rowIndex, idxConcJson).setValue(JSON.stringify(infoConc.concursos));
        alterou = true;
      }
    }

    if (idxDataBilhete > 0 && String(r.data_bilhete || '').trim() !== '') {
      const dataNorm = normalizarDataBilhete_(r.data_bilhete);
      if (dataNorm && dataNorm !== String(r.data_bilhete).trim()) {
        sheet.getRange(r._rowIndex, idxDataBilhete).setValue(dataNorm);
        alterou = true;
      }
    }

    if (alterou) rodadasAtualizadas += 1;
  });

  return rodadasAtualizadas;
}

function migrarParaMultiBolao() {
  inicializarPlanilha();

  const dataAgora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const bolaoIdPadrao = CONFIG_BOLAO.DEFAULT_BOLAO_ID;

  const boloesData = getSheetData(SHEET_NAMES.BOLOES);
  let bolaoCriado = false;
  const bolaoPadraoExiste = boloesData.rows.some(b => String(b.bolao_id).trim() === bolaoIdPadrao);

  if (!bolaoPadraoExiste) {
    boloesData.sheet.appendRow([
      bolaoIdPadrao,
      CONFIG_BOLAO.DEFAULT_BOLAO_NOME,
      'FREQUENTE',
      'ATIVO',
      CONFIG_BOLAO.DEFAULT_BOLAO_COR,
      CONFIG_BOLAO.NOME_RECEBEDOR,
      CONFIG_BOLAO.CHAVE_PIX,
      gerarCodigoConvite('AMEBA'),
      'SIM',
      CONFIG_BOLAO.PASTA_DRIVE_COMPROVANTES,
      dataAgora
    ]);
    bolaoCriado = true;
  }

  const userData = getSheetData(SHEET_NAMES.USUARIOS);
  const membrosData = getSheetData(SHEET_NAMES.MEMBROS_BOLAO);

  const vinculosExistentes = new Set(
    membrosData.rows.map(m => `${String(m.bolao_id).trim()}|${String(m.id_usuario).trim()}`)
  );

  let usuariosAtualizados = 0;
  let membrosVinculados = 0;

  userData.rows.forEach(u => {
    if (!String(u.id_usuario || '').trim()) return;

    const telNorm = normalizarTelefone(u.telefone);
    if (telNorm && String(u.telefone).trim() !== telNorm) {
      userData.sheet.getRange(u._rowIndex, 4).setValue(telNorm);
    }

    const ehAdminLegado = String(u.perfil || '').trim().toLowerCase() === 'admin';
    if (String(u.super_admin || '').trim() === '') {
      userData.sheet.getRange(u._rowIndex, 9).setValue(ehAdminLegado ? 'SIM' : 'NAO');
      usuariosAtualizados += 1;
    }

    if (String(u.push_subscription || '').trim() === '') {
      userData.sheet.getRange(u._rowIndex, 8).setValue('ONESIGNAL:mega_' + String(u.id_usuario).trim());
    }

    const ativo = String(u.ativo || '').trim().toUpperCase() === 'SIM';
    const chaveVinculo = `${bolaoIdPadrao}|${String(u.id_usuario).trim()}`;
    if (ativo && !vinculosExistentes.has(chaveVinculo)) {
      membrosData.sheet.appendRow([
        `${bolaoIdPadrao}_${u.id_usuario}`,
        bolaoIdPadrao,
        u.id_usuario,
        telNorm,
        ehAdminLegado ? 'admin_bolao' : 'participante',
        'APROVADO',
        dataAgora,
        dataAgora,
        'MIGRACAO',
        1
      ]);
      vinculosExistentes.add(chaveVinculo);
      membrosVinculados += 1;
    }
  });

  // Garante cota_padrao preenchida (1) nos vínculos antigos sem valor
  const idxCotaCol = membrosData.headers.indexOf('cota_padrao') + 1;
  if (idxCotaCol > 0) {
    membrosData.rows.forEach(m => {
      if (String(m.id_vinculo || '').trim() && String(m.cota_padrao === undefined || m.cota_padrao === null ? '' : m.cota_padrao).trim() === '') {
        membrosData.sheet.getRange(m._rowIndex, idxCotaCol).setValue(1);
      }
    });
  }

  const rodadasMigradas = preencherBolaoIdEmAba(SHEET_NAMES.RODADAS, 10, bolaoIdPadrao);
  const rodadasBilheteAtualizadas = migrarCamposBilheteRodadas_();
  const participacoesMigradas = preencherBolaoIdEmAba(SHEET_NAMES.PARTICIPACOES, 10, bolaoIdPadrao);
  const comprovantesMigrados = preencherBolaoIdEmAba(SHEET_NAMES.COMPROVANTES, 8, bolaoIdPadrao);
  const pasta = obterOuCriarPastaComprovantes(CONFIG_BOLAO.PASTA_DRIVE_COMPROVANTES);

  const resumo = {
    bolaoPadraoCriado: bolaoCriado,
    usuariosAtualizados,
    membrosVinculados,
    rodadasMigradas,
    rodadasBilheteAtualizadas,
    participacoesMigradas,
    comprovantesMigrados,
    pastaDrive: pasta.getUrl()
  };

  Logger.log('=== MIGRAÇÃO CONCLUÍDA ===');
  Logger.log(JSON.stringify(resumo, null, 2));
  return resumo;
}

function preencherBolaoIdEmAba(sheetName, colBolaoId, bolaoIdPadrao) {
  const { sheet, rows } = getSheetData(sheetName);
  let alteradas = 0;

  rows.forEach(r => {
    const primeiraChave = HEADERS_PLANILHA[sheetName][0];
    const temRegistro = String(r[primeiraChave] || '').trim() !== '';
    const bolaoAtual = String(r.bolao_id || '').trim();
    if (temRegistro && !bolaoAtual) {
      sheet.getRange(r._rowIndex, colBolaoId).setValue(bolaoIdPadrao);
      alteradas += 1;
    }
  });

  return alteradas;
}

function autorizarDriveEAtualizarAbas() {
  return migrarParaMultiBolao();
}

// =========================================================================
// HELPERS MULTI-BOLÃO (RESOLUÇÃO DE SESSÃO E PERMISSÕES)
// =========================================================================
function resolverBolaoId(bolaoIdInformado) {
  const limpo = String(bolaoIdInformado || '').trim();
  if (limpo) return limpo;
  return CONFIG_BOLAO.DEFAULT_BOLAO_ID;
}

function obterBolaoPorId(bolaoId) {
  const alvoId = resolverBolaoId(bolaoId);
  const boloes = getSheetData(SHEET_NAMES.BOLOES).rows;
  const encontrado = boloes.find(b => String(b.bolao_id).trim() === alvoId);

  if (encontrado) {
    return {
      _rowIndex: encontrado._rowIndex,
      bolao_id: String(encontrado.bolao_id).trim(),
      nome: String(encontrado.nome || CONFIG_BOLAO.DEFAULT_BOLAO_NOME).trim(),
      tipo: String(encontrado.tipo || 'FREQUENTE').trim().toUpperCase(),
      status: String(encontrado.status || 'ATIVO').trim().toUpperCase(),
      cor_tema: String(encontrado.cor_tema || CONFIG_BOLAO.DEFAULT_BOLAO_COR).trim(),
      recebedor_nome: String(encontrado.recebedor_nome || CONFIG_BOLAO.NOME_RECEBEDOR).trim(),
      chave_pix: String(encontrado.chave_pix || CONFIG_BOLAO.CHAVE_PIX).trim(),
      codigo_convite: String(encontrado.codigo_convite || '').trim(),
      convite_ativo: isVerdadeiro_(encontrado.convite_ativo),
      pasta_drive: String(encontrado.pasta_drive || CONFIG_BOLAO.PASTA_DRIVE_COMPROVANTES).trim(),
      data_criacao: encontrado.data_criacao || ''
    };
  }

  return {
    _rowIndex: null,
    bolao_id: alvoId,
    nome: CONFIG_BOLAO.DEFAULT_BOLAO_NOME,
    tipo: 'FREQUENTE',
    status: 'ATIVO',
    cor_tema: CONFIG_BOLAO.DEFAULT_BOLAO_COR,
    recebedor_nome: CONFIG_BOLAO.NOME_RECEBEDOR,
    chave_pix: CONFIG_BOLAO.CHAVE_PIX,
    codigo_convite: '',
    convite_ativo: true,
    pasta_drive: CONFIG_BOLAO.PASTA_DRIVE_COMPROVANTES,
    data_criacao: ''
  };
}

function ehSuperAdmin(userObj) {
  if (!userObj) return false;
  if (isVerdadeiro_(userObj.super_admin)) return true;
  if (String(userObj.super_admin == null ? '' : userObj.super_admin).trim() === '' &&
      String(userObj.perfil || '').trim().toLowerCase() === 'admin') return true;
  return false;
}

function obterVinculoMembro(idUsuario, bolaoId) {
  const alvoBolao = resolverBolaoId(bolaoId);
  const membros = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows;
  return membros.find(m =>
    String(m.bolao_id).trim() === alvoBolao &&
    String(m.id_usuario).trim() === String(idUsuario || '').trim()
  ) || null;
}

function ehAdminDoBolao(idUsuario, bolaoId) {
  const usuarios = getSheetData(SHEET_NAMES.USUARIOS).rows;
  const user = usuarios.find(u => String(u.id_usuario).trim() === String(idUsuario || '').trim());
  if (!user || !usuarioAtivo_(user.ativo)) return false;
  if (ehSuperAdmin(user)) return true;

  const vinculo = obterVinculoMembro(user.id_usuario, bolaoId);
  return Boolean(
    vinculo &&
    String(vinculo.status_membro).toUpperCase() === 'APROVADO' &&
    String(vinculo.papel).toLowerCase() === 'admin_bolao'
  );
}

function verificarAcessoBolao(idUsuario, bolaoId) {
  const uid = String(idUsuario || '').trim();
  if (!uid) {
    return { permitido: false, code: 'UNAUTHORIZED', message: 'Identificação de usuário obrigatória.' };
  }

  const usuarios = getSheetData(SHEET_NAMES.USUARIOS).rows;
  const user = usuarios.find(u =>
    String(u.id_usuario).trim() === uid &&
    usuarioAtivo_(u.ativo)
  );

  if (!user) {
    return { permitido: false, code: 'UNAUTHORIZED', message: 'Sessão inválida ou usuário inativo.' };
  }

  const boloes = getSheetData(SHEET_NAMES.BOLOES).rows;
  const bolaoExiste = boloes.length === 0
    ? (bolaoId === CONFIG_BOLAO.DEFAULT_BOLAO_ID)
    : boloes.some(b => String(b.bolao_id).trim() === bolaoId);

  if (!bolaoExiste) {
    return { permitido: false, code: 'NOT_FOUND', message: 'Bolão não encontrado.' };
  }

  const superAdmin = ehSuperAdmin(user);
  if (superAdmin) {
    return {
      permitido: true,
      user,
      superAdmin: true,
      papel: 'admin_bolao',
      status_membro: 'APROVADO'
    };
  }

  const membrosTodos = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows;
  if (membrosTodos.length === 0 && bolaoId === CONFIG_BOLAO.DEFAULT_BOLAO_ID) {
    return {
      permitido: true,
      user,
      superAdmin: false,
      papel: String(user.perfil || '').toLowerCase() === 'admin' ? 'admin_bolao' : 'participante',
      status_membro: 'APROVADO'
    };
  }

  const vinculo = membrosTodos.find(m =>
    String(m.bolao_id).trim() === bolaoId &&
    String(m.id_usuario).trim() === uid
  );

  if (!vinculo) {
    return {
      permitido: false,
      code: 'FORBIDDEN',
      message: 'Você não está vinculado a este bolão.'
    };
  }

  const statusMembro = String(vinculo.status_membro || '').trim().toUpperCase();
  if (statusMembro === 'PENDENTE') {
    return {
      permitido: false,
      code: 'PENDENTE',
      message: 'Sua entrada neste bolão ainda está aguardando aprovação do administrador.'
    };
  }

  if (statusMembro !== 'APROVADO') {
    return {
      permitido: false,
      code: 'FORBIDDEN',
      message: 'Seu acesso a este bolão não está liberado (' + statusMembro + ').'
    };
  }

  return {
    permitido: true,
    user,
    superAdmin: false,
    papel: String(vinculo.papel || 'participante').trim().toLowerCase(),
    status_membro: 'APROVADO'
  };
}

function calcularResumoBoloesParaUsuario_(idUsuario) {
  const uid = String(idUsuario || '').trim();
  const rodadas = getSheetData(SHEET_NAMES.RODADAS).rows;
  const participacoes = getSheetData(SHEET_NAMES.PARTICIPACOES).rows;

  const mapa = {};
  const garantir = bId => {
    if (!mapa[bId]) {
      mapa[bId] = {
        valor_pendente: 0,
        total_jogos: 0,
        concursosSet: new Set(),
        rodadasSet: new Set()
      };
    }
    return mapa[bId];
  };

  rodadas.forEach(r => {
    if (!String(r.id_rodada || '').trim()) return;
    const bId = String(r.bolao_id || '').trim() || CONFIG_BOLAO.DEFAULT_BOLAO_ID;
    const acc = garantir(bId);

    const jogos = parseJsonSeguro(r.jogos_json, []);
    if (Array.isArray(jogos)) acc.total_jogos += jogos.length;

    const infoConc = obterConcursosDaRodada_(r);
    if (infoConc.concursos.length > 0) {
      infoConc.concursos.forEach(c => acc.concursosSet.add(c));
      acc.rodadasSet.add(`${infoConc.concursoInicio}_${infoConc.concursoFim}`);
    } else {
      acc.rodadasSet.add('id_' + String(r.id_rodada).trim());
    }
  });

  participacoes.forEach(p => {
    if (!String(p.id_participacao || '').trim()) return;
    if (String(p.id_usuario || '').trim() !== uid) return;
    const bId = String(p.bolao_id || '').trim() || CONFIG_BOLAO.DEFAULT_BOLAO_ID;
    const acc = garantir(bId);
    const dev = parseNumeroBRL_(p.valor_devido);
    const pag = parseNumeroBRL_(p.valor_pago);
    const saldo = Math.max(0, Number((dev - pag).toFixed(2)));
    if (saldo > 0) {
      acc.valor_pendente = Number((acc.valor_pendente + saldo).toFixed(2));
    }
  });

  return mapa;
}

function extrairStatsBolao_(resumoMap, bolaoId, aprovado) {
  if (!aprovado) return {};
  const st = resumoMap[bolaoId];
  if (!st) {
    return {
      valor_pendente: 0,
      total_jogos: 0,
      total_concursos: 0,
      total_rodadas: 0
    };
  }
  return {
    valor_pendente: Number((st.valor_pendente || 0).toFixed(2)),
    total_jogos: st.total_jogos || 0,
    total_concursos: st.concursosSet ? st.concursosSet.size : 0,
    total_rodadas: st.rodadasSet ? st.rodadasSet.size : 0
  };
}

function listarBoloesDoUsuario(userObj) {
  const boloes = getSheetData(SHEET_NAMES.BOLOES).rows;
  const membros = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows;
  const isSuper = ehSuperAdmin(userObj);
  const resumoMap = calcularResumoBoloesParaUsuario_(userObj.id_usuario);

  const mapaBoloes = {};
  boloes.forEach(b => {
    const id = String(b.bolao_id || '').trim();
    if (!id) return;
    mapaBoloes[id] = obterBolaoPorId(id);
  });

  if (boloes.length === 0 && membros.length === 0) {
    const padrao = obterBolaoPorId(CONFIG_BOLAO.DEFAULT_BOLAO_ID);
    return [{
      bolao_id: padrao.bolao_id,
      nome: padrao.nome,
      tipo: padrao.tipo,
      status: padrao.status,
      cor_tema: padrao.cor_tema,
      recebedor_nome: padrao.recebedor_nome,
      chave_pix: padrao.chave_pix,
      papel: isSuper ? 'admin_bolao' : 'participante',
      status_membro: 'APROVADO',
      ...extrairStatsBolao_(resumoMap, padrao.bolao_id, true)
    }];
  }

  const lista = [];
  const adicionados = new Set();

  membros
    .filter(m => String(m.id_usuario).trim() === String(userObj.id_usuario).trim())
    .forEach(m => {
      const bId = String(m.bolao_id || '').trim();
      const b = mapaBoloes[bId];
      if (!b) return;
      adicionados.add(bId);

      const statusMembro = isSuper ? 'APROVADO' : String(m.status_membro || 'PENDENTE').trim().toUpperCase();
      const aprovado = statusMembro === 'APROVADO';

      lista.push({
        bolao_id: b.bolao_id,
        nome: b.nome,
        tipo: b.tipo,
        status: b.status,
        cor_tema: b.cor_tema,
        recebedor_nome: aprovado ? b.recebedor_nome : '',
        chave_pix: aprovado ? b.chave_pix : '',
        papel: aprovado ? (isSuper ? 'admin_bolao' : String(m.papel || 'participante').trim().toLowerCase()) : 'participante',
        status_membro: statusMembro,
        data_solicitacao: m.data_solicitacao || '',
        ...extrairStatsBolao_(resumoMap, b.bolao_id, aprovado)
      });
    });

  if (isSuper) {
    Object.keys(mapaBoloes).forEach(bId => {
      if (adicionados.has(bId)) return;
      const b = mapaBoloes[bId];
      lista.push({
        bolao_id: b.bolao_id,
        nome: b.nome,
        tipo: b.tipo,
        status: b.status,
        cor_tema: b.cor_tema,
        recebedor_nome: b.recebedor_nome,
        chave_pix: b.chave_pix,
        papel: 'admin_bolao',
        status_membro: 'APROVADO',
        data_solicitacao: '',
        ...extrairStatsBolao_(resumoMap, b.bolao_id, true)
      });
    });
  }

  const pesoOrdem = item => {
    if (item.status_membro === 'APROVADO' && item.status === 'ATIVO') return 1;
    if (item.status_membro === 'APROVADO') return 2;
    if (item.status_membro === 'PENDENTE') return 3;
    return 4;
  };

  lista.sort((a, b) => {
    const diff = pesoOrdem(a) - pesoOrdem(b);
    if (diff !== 0) return diff;
    return String(a.nome).localeCompare(String(b.nome));
  });

  return lista;
}

function salvarComprovanteNoDrive(arquivoBase64, nomeArquivo, mimeType, idParticipacao, idUsuario, nomePastaDrive) {
  if (!arquivoBase64) return '';

  const pasta = obterOuCriarPastaComprovantes(nomePastaDrive);
  const bytes = Utilities.base64Decode(arquivoBase64);

  let extensao = '.jpg';
  if (nomeArquivo && nomeArquivo.indexOf('.') !== -1) {
    extensao = nomeArquivo.substring(nomeArquivo.lastIndexOf('.')).toLowerCase();
  } else if (mimeType === 'application/pdf') {
    extensao = '.pdf';
  } else if (mimeType === 'image/png') {
    extensao = '.png';
  }

  const nomeFinal = `${idParticipacao}_${idUsuario}_${new Date().getTime()}${extensao}`;
  const blob = Utilities.newBlob(bytes, mimeType || 'application/octet-stream', nomeFinal);
  const arquivo = pasta.createFile(blob);
  arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return arquivo.getUrl();
}

// =========================================================================
// ROTEAMENTO HTTP (doGet / doPost)
// =========================================================================
function doGet(e) {
  inicializarPlanilha();
  return ContentService.createTextOutput(JSON.stringify({
    status: 'online',
    fase: 13,
    suporte_multi_concurso: true,
    suporte_data_bilhete: true,
    suporte_edicao_admin: true,
    suporte_painel_unificado: true,
    suporte_cobranca_push: true,
    suporte_add_membro: true,
    suporte_cota_padrao: true,
    suporte_resultado_retroativo: true,
    suporte_creditos: true,
    suporte_agrupamento_rodadas: true,
    suporte_resumo_boloes: true,
    suporte_consolidacao_edicao: true,
    suporte_push_admin_convite: true,
    suporte_push_admin_pagamento: true,
    suporte_push_todos_pagamento: true
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    inicializarPlanilha();
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse({ success: false, ok: false, message: 'Requisição inválida.' });
    }

    delete payload._internal;
    const action = String(payload.action || '').trim();

    if (action === 'login') return jsonResponse(handleLogin(payload));
    if (action === 'validarConvite') return jsonResponse(validarConvite(payload.codigo_convite));
    if (action === 'verificarTelefoneConvite') {
      return jsonResponse(verificarTelefoneConvite(payload.codigo_convite, payload.telefone));
    }

    if (action === 'solicitarEntradaConvite') return jsonResponse(solicitarEntradaConvite(payload));

    const usuarioSessao = obterUsuarioDaSessao_(payload.session_token);
    if (!usuarioSessao) {
      return jsonResponse({
        success: false,
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Sua sessão expirou ou é inválida. Entre novamente no portal.'
      });
    }

    const uidAutenticado = String(usuarioSessao.id_usuario);
    payload._id_usuario_alvo = String(payload.id_usuario || '').trim();
    payload.id_usuario = uidAutenticado;
    payload.adminId = uidAutenticado;
    payload.atorId = uidAutenticado;

    switch (action) {
      case 'getMeusBoloes':
        return jsonResponse(handleGetMeusBoloes(payload));
      case 'getDashboard':
        return jsonResponse(handleGetDashboard(payload));
      case 'criarRodada':
        return jsonResponse(handleCriarRodada(payload));
      case 'editarRodada':
        return jsonResponse(handleEditarRodada(payload));
      case 'excluirRodada':
        return jsonResponse(handleExcluirRodada(payload));
      case 'editarParticipacao':
        return jsonResponse(handleEditarParticipacao(payload));
      case 'parsearBilheteOCR':
        return jsonResponse(handleParsearBilheteOCR(payload));
      case 'registrarPagamento':
        return jsonResponse(handleRegistrarPagamento(payload));
      case 'registrarPagamentoOuCredito':
        return jsonResponse(handleRegistrarPagamentoOuCredito(payload));
      case 'cadastrarUsuario':
        return jsonResponse(handleCadastrarUsuario(payload));
      case 'atualizarNomeComprovante':
        return jsonResponse(handleAtualizarNomeComprovante(payload));
      case 'sugerirNomeComprovante':
        return jsonResponse(handleSugerirNomeComprovante(payload));
      case 'salvarPushSubscription':
        return jsonResponse(handleSalvarPushSubscription(payload));
      case 'buscarResultadoAgora':
        return jsonResponse(handleBuscarResultadoAgora(payload));
      case 'salvarResultadoConcurso':
        return jsonResponse(handleSalvarResultadoConcurso(payload));
      case 'excluirResultadoConcurso':
        return jsonResponse(handleExcluirResultadoConcurso(payload));
      case 'notificarDevedoresAgora':
        return jsonResponse(handleNotificarDevedoresAgora(payload));
      case 'atualizarConfigPix':
        return jsonResponse(handleAtualizarConfigPix(payload));
      case 'listarPendentes':
        return jsonResponse(listarPendentes(payload));
      case 'decidirSolicitacao':
        return jsonResponse(decidirSolicitacao(payload));
      case 'obterConfigAdminBolao':
        return jsonResponse(obterConfigAdminBolao(payload));
      case 'atualizarConviteBolao':
        return jsonResponse(atualizarConviteBolao(payload));
      case 'listarMembrosBolao':
        return jsonResponse(listarMembrosBolao(payload));
      case 'listarUsuariosDisponiveisBolao':
        return jsonResponse(listarUsuariosDisponiveisBolao(payload));
      case 'adicionarMembroBolao':
        return jsonResponse(adicionarMembroBolao(payload));
      case 'gerenciarMembroBolao':
        return jsonResponse(gerenciarMembroBolao(payload));
      case 'listarBoloesAdmin':
        return jsonResponse(listarBoloesAdmin(payload));
      case 'criarBolao':
        return jsonResponse(criarBolao(payload));
      case 'atualizarBolao':
        return jsonResponse(atualizarBolao(payload));
      case 'arquivarBolao':
        return jsonResponse(arquivarBolao(payload));
      default:
        return jsonResponse({ success: false, message: 'Ação inválida.' });
    }
  } catch (err) {
    return jsonResponse({ success: false, message: 'Erro interno: ' + err.message });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function criarSessaoUsuario_(idUsuario) {
  const uid = String(idUsuario || '').trim();
  if (!uid) throw new Error('Não foi possível criar a sessão do usuário.');
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('sessao_' + token, uid, 21600);
  return token;
}

function obterUsuarioDaSessao_(token) {
  const chave = String(token || '').trim();
  if (!chave) return null;
  const cache = CacheService.getScriptCache();
  const uid = cache.get('sessao_' + chave);
  if (!uid) return null;
  const user = getSheetData(SHEET_NAMES.USUARIOS).rows.find(u => String(u.id_usuario || '').trim() === uid);
  if (!user || !isVerdadeiro_(user.ativo)) {
    cache.remove('sessao_' + chave);
    return null;
  }
  cache.put('sessao_' + chave, uid, 21600);
  return user;
}

function usuarioAtivo_(valor) {
  return isVerdadeiro_(valor);
}

function getSheetData(sheetName) {
  inicializarPlanilha();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const rows = data.slice(1).map((row, idx) => {
    let obj = { _rowIndex: idx + 2 };
    headers.forEach((h, i) => obj[h] = row[i]);
    return obj;
  });
  return { sheet, headers, rows };
}

// =========================================================================
// HANDLERS PRINCIPAIS (MULTI-BOLÃO + MULTI-CONCURSO + EDIÇÃO ADMIN)
// =========================================================================
function handleLogin({ telefone, senha, bolao_id }) {
  const { sheet, rows } = getSheetData(SHEET_NAMES.USUARIOS);
  const telLimpo = normalizarTelefone(telefone);

  const user = rows.find(u =>
    normalizarTelefone(u.telefone) === telLimpo &&
    String(u.senha).trim() === String(senha).trim() &&
    usuarioAtivo_(u.ativo)
  );

  if (!user) {
    return { success: false, message: 'Telefone ou senha inválidos, ou usuário inativo.' };
  }

  // Garante identificador Push OneSignal vinculado automaticamente na planilha
  if (String(user.push_subscription || '').trim() === '' && user._rowIndex) {
    sheet.getRange(user._rowIndex, 8).setValue('ONESIGNAL:mega_' + String(user.id_usuario).trim());
  }

  const superAdmin = ehSuperAdmin(user);
  const meusBoloes = listarBoloesDoUsuario(user);

  const aprovadosAtivos = meusBoloes.filter(b => b.status_membro === 'APROVADO' && b.status === 'ATIVO');
  const aprovadosTodos = meusBoloes.filter(b => b.status_membro === 'APROVADO');

  let bolaoEscolhido = null;
  if (bolao_id) {
    bolaoEscolhido = aprovadosTodos.find(b => b.bolao_id === String(bolao_id).trim()) || null;
  }
  if (!bolaoEscolhido && aprovadosAtivos.length === 1) {
    bolaoEscolhido = aprovadosAtivos[0];
  } else if (!bolaoEscolhido && aprovadosTodos.length === 1) {
    bolaoEscolhido = aprovadosTodos[0];
  }

  let bolaoAtualPayload = null;
  let configPixPayload = {
    NOME_RECEBEDOR: '',
    CHAVE_PIX: '',
    URL_PORTAL: CONFIG_BOLAO.URL_PORTAL
  };
  let ehAdminSessao = superAdmin;

  if (bolaoEscolhido) {
    const bolaoCompleto = obterBolaoPorId(bolaoEscolhido.bolao_id);
    ehAdminSessao = superAdmin || (bolaoEscolhido.papel === 'admin_bolao');
    bolaoAtualPayload = {
      bolao_id: bolaoCompleto.bolao_id,
      nome: bolaoCompleto.nome,
      tipo: bolaoCompleto.tipo,
      status: bolaoCompleto.status,
      cor_tema: bolaoCompleto.cor_tema,
      recebedor_nome: bolaoCompleto.recebedor_nome,
      chave_pix: bolaoCompleto.chave_pix,
      papel: ehAdminSessao ? 'admin_bolao' : 'participante'
    };
    configPixPayload = {
      NOME_RECEBEDOR: bolaoCompleto.recebedor_nome,
      CHAVE_PIX: bolaoCompleto.chave_pix,
      URL_PORTAL: CONFIG_BOLAO.URL_PORTAL
    };
  }

  return {
    success: true,
    user: {
      id_usuario: user.id_usuario,
      nome: user.nome,
      nome_comprovante: user.nome_comprovante || user.nome,
      telefone: normalizarTelefone(user.telefone),
      perfil: ehAdminSessao ? 'admin' : 'user',
      super_admin: superAdmin
    },
    bolao_id: bolaoAtualPayload ? bolaoAtualPayload.bolao_id : '',
    bolaoAtual: bolaoAtualPayload,
    boloes: meusBoloes,
    configPix: configPixPayload,
    session_token: criarSessaoUsuario_(user.id_usuario)
  };
}

function handleGetMeusBoloes({ id_usuario }) {
  const uid = String(id_usuario || '').trim();
  if (!uid) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Usuário não informado.' };
  }

  const { rows } = getSheetData(SHEET_NAMES.USUARIOS);
  const user = rows.find(u =>
    String(u.id_usuario).trim() === uid &&
    usuarioAtivo_(u.ativo)
  );

  if (!user) {
    return { success: false, code: 'UNAUTHORIZED', message: 'Sessão inválida ou usuário inativo.' };
  }

  const superAdmin = ehSuperAdmin(user);
  const boloes = listarBoloesDoUsuario(user);

  return {
    success: true,
    user: {
      id_usuario: user.id_usuario,
      nome: user.nome,
      nome_comprovante: user.nome_comprovante || user.nome,
      telefone: normalizarTelefone(user.telefone),
      super_admin: superAdmin
    },
    boloes
  };
}

function parseJsonSeguro(texto, fallback) {
  if (!texto) return fallback;
  try {
    return JSON.parse(texto);
  } catch (_) {
    return fallback;
  }
}

function pertenceAoBolao(registro, bolaoIdAlvo) {
  const bId = String(registro.bolao_id || '').trim() || CONFIG_BOLAO.DEFAULT_BOLAO_ID;
  return bId === bolaoIdAlvo;
}

function handleGetDashboard(payload) {
  const req = payload || {};
  const bolaoId = resolverBolaoId(req.bolao_id);
  const chamadaInterna = req._internal === true;

  let acesso = {
    permitido: true,
    superAdmin: false,
    papel: 'participante',
    user: null
  };

  if (!chamadaInterna) {
    acesso = verificarAcessoBolao(req.id_usuario, bolaoId);
    if (!acesso.permitido) {
      return {
        success: false,
        code: acesso.code,
        message: acesso.message
      };
    }
  }

  const bolaoAtual = obterBolaoPorId(bolaoId);

  const todosUsuariosAtivos = getSheetData(SHEET_NAMES.USUARIOS).rows
    .filter(u => usuarioAtivo_(u.ativo));

  const membrosTodos = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows;
  const membrosDoBolao = membrosTodos.filter(m =>
    String(m.bolao_id).trim() === bolaoId &&
    String(m.status_membro).toUpperCase() === 'APROVADO'
  );

  let usuarios;
  if (membrosTodos.length > 0) {
    const mapaPapel = {};
    const mapaCota = {};
    membrosDoBolao.forEach(m => {
      const uid = String(m.id_usuario).trim();
      mapaPapel[uid] = String(m.papel || 'participante').trim().toLowerCase();
      mapaCota[uid] = parseCotaPadrao_(m.cota_padrao, 1);
    });

    usuarios = todosUsuariosAtivos
      .filter(u => Boolean(mapaPapel[String(u.id_usuario).trim()]))
      .map(u => {
        const uid = String(u.id_usuario).trim();
        return {
          ...u,
          papel_bolao: ehSuperAdmin(u) ? 'admin_bolao' : mapaPapel[uid],
          cota_padrao: mapaCota[uid] !== undefined ? mapaCota[uid] : 1
        };
      });
  } else if (bolaoId === CONFIG_BOLAO.DEFAULT_BOLAO_ID) {
    usuarios = todosUsuariosAtivos.map(u => ({
      ...u,
      papel_bolao: ehSuperAdmin(u) ? 'admin_bolao' : 'participante',
      cota_padrao: 1
    }));
  } else {
    usuarios = [];
  }

  const rodadasRaw = getSheetData(SHEET_NAMES.RODADAS).rows.filter(r => pertenceAoBolao(r, bolaoId));
  const participacoes = getSheetData(SHEET_NAMES.PARTICIPACOES).rows.filter(p => pertenceAoBolao(p, bolaoId));
  const comprovantes = getSheetData(SHEET_NAMES.COMPROVANTES).rows.filter(c => pertenceAoBolao(c, bolaoId));
  const resultadosRaw = getSheetData(SHEET_NAMES.RESULTADOS).rows;
  const creditosRaw = getSheetData(SHEET_NAMES.CREDITOS).rows.filter(c => pertenceAoBolao(c, bolaoId));

  const mapaLinksPorPart = {};
  comprovantes.forEach(c => {
    const pid = c.id_participacao;
    const link = String(c.link_comprovante || '').trim();
    if (pid && link) {
      if (!mapaLinksPorPart[pid]) mapaLinksPorPart[pid] = [];
      mapaLinksPorPart[pid].push(link);
    }
  });

  const todosUsuariosPorId = {};
  getSheetData(SHEET_NAMES.USUARIOS).rows.forEach(u => {
    const uid = String(u.id_usuario || '').trim();
    if (uid) todosUsuariosPorId[uid] = u;
  });

  const mapaUsuarios = {};
  usuarios.forEach(u => {
    const uid = String(u.id_usuario || '').trim();
    if (!uid) return;
    mapaUsuarios[uid] = {
      id_usuario: uid,
      nome: u.nome,
      nome_comprovante: u.nome_comprovante || u.nome,
      telefone: normalizarTelefone(u.telefone),
      push_subscription: u.push_subscription || ('ONESIGNAL:mega_' + uid),
      divida_atual: 0,
      historico_dividas_geradas: 0,
      rodadas_pendentes: 0
    };
  });

  const participacoesComLinks = participacoes.map(p => {
    const uid = String(p.id_usuario || '').trim();
    const devido = Number(parseNumeroBRL_(p.valor_devido).toFixed(2));
    const pago = Number(parseNumeroBRL_(p.valor_pago).toFixed(2));
    const saldo = Math.max(0, Number((devido - pago).toFixed(2)));

    if (uid && !mapaUsuarios[uid]) {
      const uCad = todosUsuariosPorId[uid] || {};
      mapaUsuarios[uid] = {
        id_usuario: uid,
        nome: String(uCad.nome || p.nome_usuario || uid).trim(),
        nome_comprovante: String(uCad.nome_comprovante || uCad.nome || p.nome_usuario || uid).trim(),
        telefone: normalizarTelefone(uCad.telefone || ''),
        push_subscription: uCad.push_subscription || ('ONESIGNAL:mega_' + uid),
        divida_atual: 0,
        historico_dividas_geradas: 0,
        rodadas_pendentes: 0
      };
    }

    if (uid && mapaUsuarios[uid]) {
      mapaUsuarios[uid].historico_dividas_geradas = Number((mapaUsuarios[uid].historico_dividas_geradas + devido).toFixed(2));

      if (saldo > 0) {
        mapaUsuarios[uid].divida_atual = Number((mapaUsuarios[uid].divida_atual + saldo).toFixed(2));
        mapaUsuarios[uid].rodadas_pendentes += 1;
      }
    }

    return {
      ...p,
      id_usuario: uid,
      valor_devido: devido,
      valor_pago: pago,
      bolao_id: bolaoId,
      links_comprovantes: mapaLinksPorPart[p.id_participacao] || []
    };
  });

  const rodadas = rodadasRaw.map(r => {
    const infoConc = obterConcursosDaRodada_(r);
    return {
      ...r,
      bolao_id: bolaoId,
      concurso: infoConc.concursoInicio,
      concurso_inicio: infoConc.concursoInicio,
      concurso_fim: infoConc.concursoFim,
      concursos: infoConc.concursos,
      concurso_display: infoConc.concursoDisplay,
      data_bilhete: normalizarDataBilhete_(r.data_bilhete) || String(r.data_bilhete || '').trim(),
      jogos: parseJsonSeguro(r.jogos_json, [])
    };
  }).reverse();

  const resultados = resultadosRaw.map(res => ({
    concurso: String(res.concurso || '').trim(),
    data_apuracao: res.data_apuracao || '',
    dezenas: String(res.dezenas || '')
      .split(/[\s,-]+/)
      .map(d => d.trim())
      .filter(Boolean)
      .map(d => d.padStart(2, '0')),
    acumulou: String(res.acumulou).toUpperCase() === 'SIM' || res.acumulou === true,
    valor_estimado_proximo: Number(res.valor_estimado_proximo) || 0,
    data_proximo: res.data_proximo || '',
    premiacoes: parseJsonSeguro(res.premiacoes_json, [])
  })).sort((a, b) => Number(b.concurso) - Number(a.concurso));

  const listaUsuarios = Object.values(mapaUsuarios);

  const devedoresAtuais = listaUsuarios
    .filter(u => u.divida_atual > 0)
    .sort((a, b) => b.divida_atual - a.divida_atual);

  const rankingHistorico = [...listaUsuarios]
    .filter(u => u.historico_dividas_geradas > 0)
    .sort((a, b) => b.historico_dividas_geradas - a.historico_dividas_geradas);

  const ehAdminSessao = Boolean(acesso.superAdmin || acesso.papel === 'admin_bolao');

  return {
    success: true,
    bolao_id: bolaoAtual.bolao_id,
    eh_admin_bolao: ehAdminSessao,
    papel_bolao: ehAdminSessao ? 'admin_bolao' : 'participante',
    super_admin: Boolean(acesso.superAdmin),
    bolaoAtual: {
      bolao_id: bolaoAtual.bolao_id,
      nome: bolaoAtual.nome,
      tipo: bolaoAtual.tipo,
      status: bolaoAtual.status,
      cor_tema: bolaoAtual.cor_tema,
      recebedor_nome: bolaoAtual.recebedor_nome,
      chave_pix: bolaoAtual.chave_pix,
      papel: ehAdminSessao ? 'admin_bolao' : 'participante'
    },
    boloes: acesso.user ? listarBoloesDoUsuario(acesso.user) : [],
    usuarios: usuarios.map(u => ({
      id_usuario: u.id_usuario,
      nome: u.nome,
      nome_comprovante: u.nome_comprovante || u.nome,
      perfil: u.papel_bolao === 'admin_bolao' ? 'admin' : 'user',
      papel_bolao: u.papel_bolao,
      cota_padrao: parseCotaPadrao_(u.cota_padrao, 1)
    })),
    rodadas,
    participacoes: participacoesComLinks.reverse(),
    resultados,
    devedoresAtuais,
    rankingHistorico,
    creditos: creditosRaw.map(c => ({
      id_credito: String(c.id_credito || ''),
      bolao_id: bolaoId,
      id_usuario: String(c.id_usuario || '').trim(),
      nome_usuario: String(c.nome_usuario || '').trim(),
      valor_original: Number(parseNumeroBRL_(c.valor_original).toFixed(2)),
      valor_disponivel: Number(parseNumeroBRL_(c.valor_disponivel).toFixed(2)),
      data_hora: String(c.data_hora || ''),
      metodo: String(c.metodo || 'MANUAL_USUARIO'),
      id_transacao: String(c.id_transacao || ''),
      link_comprovante: String(c.link_comprovante || ''),
      observacao: String(c.observacao || '')
    })).reverse(),
    meuCreditoDisponivel: Number(
      creditosRaw
        .filter(c => String(c.id_usuario || '').trim() === String(req.id_usuario || '').trim())
        .reduce((acc, c) => acc + parseNumeroBRL_(c.valor_disponivel), 0)
        .toFixed(2)
    ),
    configPix: {
      NOME_RECEBEDOR: bolaoAtual.recebedor_nome,
      CHAVE_PIX: bolaoAtual.chave_pix,
      URL_PORTAL: CONFIG_BOLAO.URL_PORTAL
    }
  };
}

function formatBRLGas_(v) {
  return 'R$ ' + (Number(v) || 0).toFixed(2).replace('.', ',');
}

function consumirCreditosDoUsuario_(bolaoId, idUsuario, valorNecessario, idParticipacao, dataAgora) {
  const uid = String(idUsuario || '').trim();
  let restante = Number(parseNumeroBRL_(valorNecessario).toFixed(2));
  if (!uid || restante <= 0) return { totalAbatido: 0 };

  const credData = getSheetData(SHEET_NAMES.CREDITOS);
  const disponiveis = credData.rows.filter(c =>
    pertenceAoBolao(c, bolaoId) &&
    String(c.id_usuario || '').trim() === uid &&
    parseNumeroBRL_(c.valor_disponivel) > 0
  );

  let totalAbatido = 0;

  for (let i = 0; i < disponiveis.length && restante > 0; i++) {
    const c = disponiveis[i];
    const disp = Number(parseNumeroBRL_(c.valor_disponivel).toFixed(2));
    if (disp <= 0) continue;

    const usar = Math.min(restante, disp);
    const novoDisp = Math.max(0, Number((disp - usar).toFixed(2)));

    atualizarLinhaPorColunaChave_(SHEET_NAMES.CREDITOS, 'id_credito', c.id_credito, {
      valor_disponivel: novoDisp
    });

    appendObjetoNaAba_(SHEET_NAMES.COMPROVANTES, {
      id_transacao: `CRED_${c.id_credito}_${Date.now()}_${i}`,
      id_participacao: idParticipacao,
      id_usuario: uid,
      valor_validado: usar,
      data_hora: dataAgora,
      metodo: 'CREDITO',
      link_comprovante: String(c.link_comprovante || ''),
      bolao_id: bolaoId
    });

    totalAbatido = Number((totalAbatido + usar).toFixed(2));
    restante = Math.max(0, Number((restante - usar).toFixed(2)));
  }

  return { totalAbatido };
}

function handleCriarRodada({
  adminId,
  bolao_id,
  descricao,
  valorTotal,
  concurso,
  concurso_inicio,
  concurso_fim,
  concursos,
  data_bilhete,
  jogos,
  participantes,
  agrupar_mesmo_intervalo
}) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const bolaoId = resolverBolaoId(bolao_id);
    if (!ehAdminDoBolao(adminId, bolaoId)) {
      return { success: false, message: 'Acesso negado. Apenas admin deste bolão cria rodadas.' };
    }

    let listaParticipantes = Array.isArray(participantes)
      ? participantes.filter(p => Number(p.fracao_cota || 0) > 0)
      : [];

    if (listaParticipantes.length === 0) {
      const usuariosAtivos = getSheetData(SHEET_NAMES.USUARIOS).rows.filter(u => usuarioAtivo_(u.ativo));
      const mapaNome = {};
      usuariosAtivos.forEach(u => { mapaNome[String(u.id_usuario).trim()] = String(u.nome || u.id_usuario).trim(); });

      listaParticipantes = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows
        .filter(m =>
          String(m.bolao_id || '').trim() === bolaoId &&
          String(m.status_membro || '').trim().toUpperCase() === 'APROVADO'
        )
        .map(m => {
          const uid = String(m.id_usuario || '').trim();
          return {
            id_usuario: uid,
            nome_usuario: mapaNome[uid] || uid,
            fracao_cota: parseCotaPadrao_(m.cota_padrao, 1)
          };
        })
        .filter(p => p.id_usuario && mapaNome[p.id_usuario] && p.fracao_cota > 0);
    }

    if (listaParticipantes.length === 0) {
      return { success: false, message: 'Configure a cota padrão dos membros do bolão ou selecione ao menos um participante.' };
    }

    const totalCotas = listaParticipantes.reduce((acc, p) => acc + Number(p.fracao_cota || 0), 0);

    if (totalCotas <= 0 || Math.round(totalCotas * 100) % 100 !== 0) {
      return {
        success: false,
        message: `A soma das cotas deu ${totalCotas}. Para fechar o bolão, a soma precisa ser um número inteiro (ex: quem quer 0.5 precisa formar par com outro 0.5).`
      };
    }

    const valorTotalNum = Number(parseNumeroBRL_(valorTotal).toFixed(2));
    if (valorTotalNum <= 0) {
      return { success: false, message: 'Informe um valor total maior que zero.' };
    }

    const infoConc = expandirConcursos_(
      concurso_inicio !== undefined && String(concurso_inicio).trim() !== '' ? concurso_inicio : concurso,
      concurso_fim,
      concursos
    );
    if (!infoConc.ok) {
      return { success: false, message: infoConc.message };
    }

    const dataBilheteNorm = normalizarDataBilhete_(data_bilhete);
    if (String(data_bilhete || '').trim() !== '' && !dataBilheteNorm) {
      return {
        success: false,
        message: 'Data do bilhete inválida. Use o formato DD/MM/AAAA ou DDMMMAAAA (ex: 17NOV2026).'
      };
    }

    const valorCota = Number((valorTotalNum / totalCotas).toFixed(2));
    const dataAgora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    const descricaoPadrao = infoConc.concursoInicio
      ? `${infoConc.concursoInicio} a ${infoConc.concursoFim}`
      : (String(descricao || '').trim() || 'Rodada Mega-Sena');

    const jogosSanitizados = Array.isArray(jogos)
      ? jogos
          .map(j => (Array.isArray(j) ? j.map(n => String(n).padStart(2, '0')) : []))
          .filter(j => j.length >= 6 && j.length <= 20)
      : [];

    inicializarPlanilha();

    // Se já existir rodada neste bolão com o MESMO intervalo de concursos, agrupa nela automaticamente
    const deveAgrupar = agrupar_mesmo_intervalo !== false && infoConc.concursos.length > 0;
    let rodadaExistente = null;
    if (deveAgrupar) {
      const rodadasExistentes = getSheetData(SHEET_NAMES.RODADAS).rows.filter(r => pertenceAoBolao(r, bolaoId));
      for (let i = rodadasExistentes.length - 1; i >= 0; i--) {
        const r = rodadasExistentes[i];
        const infoR = obterConcursosDaRodada_(r);
        if (infoR.concursoInicio === infoConc.concursoInicio && infoR.concursoFim === infoConc.concursoFim) {
          rodadaExistente = r;
          break;
        }
      }
    }

    let totalCreditosAbatidos = 0;

    if (rodadaExistente) {
      const idRodada = String(rodadaExistente.id_rodada).trim();
      const jogosAntigos = parseJsonSeguro(rodadaExistente.jogos_json, []);
      const jogosMesclados = (Array.isArray(jogosAntigos) ? jogosAntigos : []).concat(jogosSanitizados);
      const valorAntigo = Number(parseNumeroBRL_(rodadaExistente.valor_total).toFixed(2));
      const novoValorTotal = Number((valorAntigo + valorTotalNum).toFixed(2));

      const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
      const partsExistentes = partData.rows.filter(p => String(p.id_rodada || '').trim() === idRodada);
      const mapaPartPorUid = {};
      partsExistentes.forEach(p => { mapaPartPorUid[String(p.id_usuario || '').trim()] = p; });

      listaParticipantes.forEach((p, index) => {
        const uid = String(p.id_usuario || '').trim();
        const fracao = Number(p.fracao_cota);
        const incDevido = Number((valorCota * fracao).toFixed(2));
        const existP = mapaPartPorUid[uid];

        if (existP) {
          const devidoAtual = Number(parseNumeroBRL_(existP.valor_devido).toFixed(2));
          let pagoAtual = Number(parseNumeroBRL_(existP.valor_pago).toFixed(2));
          const novoDevido = Number((devidoAtual + incDevido).toFixed(2));
          const saldoAberto = Math.max(0, Number((novoDevido - pagoAtual).toFixed(2)));
          let dataPag = String(existP.data_pagamento || '');

          if (saldoAberto > 0) {
            const cred = consumirCreditosDoUsuario_(bolaoId, uid, saldoAberto, existP.id_participacao, dataAgora);
            if (cred.totalAbatido > 0) {
              pagoAtual = Number((pagoAtual + cred.totalAbatido).toFixed(2));
              totalCreditosAbatidos = Number((totalCreditosAbatidos + cred.totalAbatido).toFixed(2));
              dataPag = dataAgora;
            }
          }

          const novoStatus = pagoAtual >= novoDevido ? 'PAGO' : (pagoAtual > 0 ? 'PARCIAL' : 'PENDENTE');
          atualizarLinhaPorColunaChave_(SHEET_NAMES.PARTICIPACOES, 'id_participacao', existP.id_participacao, {
            valor_devido: novoDevido,
            valor_pago: pagoAtual,
            status: novoStatus,
            data_pagamento: dataPag
          });
        } else {
          const idPart = `${idRodada}_P${Date.now()}_${index + 1}`;
          const cred = consumirCreditosDoUsuario_(bolaoId, uid, incDevido, idPart, dataAgora);
          const pagoIni = cred.totalAbatido;
          if (pagoIni > 0) totalCreditosAbatidos = Number((totalCreditosAbatidos + pagoIni).toFixed(2));
          const statusIni = pagoIni >= incDevido ? 'PAGO' : (pagoIni > 0 ? 'PARCIAL' : 'PENDENTE');

          appendObjetoNaAba_(SHEET_NAMES.PARTICIPACOES, {
            id_participacao: idPart,
            id_rodada: idRodada,
            id_usuario: uid,
            nome_usuario: p.nome_usuario,
            fracao_cota: fracao,
            valor_devido: incDevido,
            valor_pago: pagoIni,
            status: statusIni,
            data_pagamento: pagoIni > 0 ? dataAgora : '',
            bolao_id: bolaoId
          });
        }
      });

      const totalCotasRodada = Number(parseNumeroBRL_(rodadaExistente.total_cotas).toFixed(2)) || totalCotas;
      const novoValorCota = totalCotasRodada > 0 ? Number((novoValorTotal / totalCotasRodada).toFixed(2)) : valorCota;

      atualizarLinhaPorColunaChave_(SHEET_NAMES.RODADAS, 'id_rodada', idRodada, {
        descricao: descricaoPadrao,
        valor_total: novoValorTotal,
        valor_cota: novoValorCota,
        jogos_json: jogosMesclados.length > 0 ? JSON.stringify(jogosMesclados) : '',
        data_bilhete: String(rodadaExistente.data_bilhete || '').trim() || dataBilheteNorm
      });

      const infoCred = totalCreditosAbatidos > 0 ? ` (${formatBRLGas_(totalCreditosAbatidos)} abatido automaticamente de créditos!)` : '';
      return {
        success: true,
        agrupada: true,
        message: `Jogos e valor (${formatBRLGas_(valorTotalNum)}) agrupados na rodada ${descricaoPadrao}! Total da rodada: ${formatBRLGas_(novoValorTotal)}.${infoCred}`,
        id_rodada: idRodada,
        bolao_id: bolaoId,
        concurso: infoConc.concursoInicio,
        concurso_fim: infoConc.concursoFim,
        concursos: infoConc.concursos,
        concurso_display: infoConc.concursoDisplay,
        data_bilhete: String(rodadaExistente.data_bilhete || '').trim() || dataBilheteNorm
      };
    }

    const idRodada = 'R' + new Date().getTime();

    appendObjetoNaAba_(SHEET_NAMES.RODADAS, {
      id_rodada: idRodada,
      data_criacao: dataAgora,
      descricao: descricaoPadrao,
      valor_total: valorTotalNum,
      total_cotas: totalCotas,
      valor_cota: valorCota,
      status: 'ABERTA',
      concurso: infoConc.concursoInicio,
      jogos_json: jogosSanitizados.length > 0 ? JSON.stringify(jogosSanitizados) : '',
      bolao_id: bolaoId,
      concurso_fim: infoConc.concursoFim,
      concursos_json: infoConc.concursos.length > 0 ? JSON.stringify(infoConc.concursos) : '',
      data_bilhete: dataBilheteNorm
    });

    listaParticipantes.forEach((p, index) => {
      const uid = String(p.id_usuario || '').trim();
      const fracao = Number(p.fracao_cota);
      const valorDevido = Number((valorCota * fracao).toFixed(2));
      const idPart = `${idRodada}_P${index + 1}`;

      const cred = consumirCreditosDoUsuario_(bolaoId, uid, valorDevido, idPart, dataAgora);
      const pagoIni = cred.totalAbatido;
      if (pagoIni > 0) totalCreditosAbatidos = Number((totalCreditosAbatidos + pagoIni).toFixed(2));
      const statusIni = pagoIni >= valorDevido ? 'PAGO' : (pagoIni > 0 ? 'PARCIAL' : 'PENDENTE');

      appendObjetoNaAba_(SHEET_NAMES.PARTICIPACOES, {
        id_participacao: idPart,
        id_rodada: idRodada,
        id_usuario: uid,
        nome_usuario: p.nome_usuario,
        fracao_cota: fracao,
        valor_devido: valorDevido,
        valor_pago: pagoIni,
        status: statusIni,
        data_pagamento: pagoIni > 0 ? dataAgora : '',
        bolao_id: bolaoId
      });
    });

    const infoCred = totalCreditosAbatidos > 0 ? ` (${formatBRLGas_(totalCreditosAbatidos)} abatido automaticamente de créditos!)` : '';
    return {
      success: true,
      agrupada: false,
      message: `Rodada ${descricaoPadrao} cadastrada e rateada com sucesso!${infoCred}`,
      id_rodada: idRodada,
      bolao_id: bolaoId,
      concurso: infoConc.concursoInicio,
      concurso_fim: infoConc.concursoFim,
      concursos: infoConc.concursos,
      concurso_display: infoConc.concursoDisplay,
      data_bilhete: dataBilheteNorm
    };
  } finally {
    lock.releaseLock();
  }
}

function normalizarIdsGrupo_(idPrincipal, idsGrupoRaw) {
  const set = new Set();
  const add = v => {
    const s = String(v || '').trim();
    if (s) set.add(s);
  };
  add(idPrincipal);
  if (Array.isArray(idsGrupoRaw)) {
    idsGrupoRaw.forEach(add);
  } else if (typeof idsGrupoRaw === 'string') {
    idsGrupoRaw.split(',').forEach(add);
  }
  return [...set];
}

function handleEditarRodada(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const bolaoId = resolverBolaoId(data.bolao_id);
    if (!ehAdminDoBolao(data.adminId || data.id_usuario, bolaoId)) {
      return { success: false, message: 'Acesso negado. Apenas admin deste bolão edita rodadas.' };
    }

    const idRodada = String(data.id_rodada || '').trim();
    if (!idRodada) return { success: false, message: 'ID da rodada não informado.' };

    const rodadasData = getSheetData(SHEET_NAMES.RODADAS);
    const rodada = rodadasData.rows.find(r => String(r.id_rodada || '').trim() === idRodada);
    if (!rodada || !pertenceAoBolao(rodada, bolaoId)) {
      return { success: false, message: 'Rodada não encontrada neste bolão.' };
    }

    const idsGrupo = normalizarIdsGrupo_(idRodada, data.ids_grupo);
    const rodadasSecundarias = rodadasData.rows.filter(r =>
      pertenceAoBolao(r, bolaoId) &&
      String(r.id_rodada || '').trim() !== idRodada &&
      idsGrupo.indexOf(String(r.id_rodada || '').trim()) >= 0
    );
    const idsSecundariosSet = new Set(rodadasSecundarias.map(r => String(r.id_rodada || '').trim()));

    const valorRaw = data.hasOwnProperty('valorTotal')
      ? data.valorTotal
      : (data.hasOwnProperty('valor_total') ? data.valor_total : rodada.valor_total);
    const valorTotalNum = Number(parseNumeroBRL_(valorRaw).toFixed(2));
    if (valorTotalNum <= 0) {
      return { success: false, message: 'Informe um valor total maior que zero.' };
    }

    const infoConc = expandirConcursos_(
      data.concurso_inicio !== undefined ? data.concurso_inicio : (data.concurso !== undefined ? data.concurso : rodada.concurso),
      data.concurso_fim !== undefined ? data.concurso_fim : rodada.concurso_fim,
      data.concursos
    );
    if (!infoConc.ok) return { success: false, message: infoConc.message };

    const dataBilheteRaw = data.hasOwnProperty('data_bilhete') ? data.data_bilhete : rodada.data_bilhete;
    const dataBilheteNorm = normalizarDataBilhete_(dataBilheteRaw);
    if (String(dataBilheteRaw || '').trim() !== '' && !dataBilheteNorm) {
      return { success: false, message: 'Data do bilhete inválida. Use DD/MM/AAAA ou DDMMMAAAA.' };
    }

    const descricaoFinal = infoConc.concursoInicio
      ? `${infoConc.concursoInicio} a ${infoConc.concursoFim}`
      : (String(data.hasOwnProperty('descricao') ? data.descricao : rodada.descricao || '').trim() || 'Rodada Mega-Sena');

    const statusFinal = ['ABERTA', 'ENCERRADA'].indexOf(String(data.status || rodada.status || 'ABERTA').toUpperCase()) >= 0
      ? String(data.status || rodada.status || 'ABERTA').toUpperCase()
      : 'ABERTA';

    let jogosJsonFinal = rodada.jogos_json || '';
    if (Array.isArray(data.jogos)) {
      const jogosSanitizados = data.jogos
        .map(j => (Array.isArray(j) ? j.map(n => String(n).padStart(2, '0')) : []))
        .filter(j => j.length >= 6 && j.length <= 20);
      jogosJsonFinal = jogosSanitizados.length > 0 ? JSON.stringify(jogosSanitizados) : '';
    }

    const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
    const partsDaPrincipal = partData.rows.filter(p => String(p.id_rodada || '').trim() === idRodada);
    const partsSecundarias = partData.rows.filter(p => idsSecundariosSet.has(String(p.id_rodada || '').trim()));

    // Consolida o total já pago e a última data de pagamento de cada usuário em todo o grupo
    const pagoAcumuladoPorUid = {};
    const dataPagPorUid = {};
    const idsPartSecPorUid = {};

    const acumularPago_ = p => {
      const uid = String(p.id_usuario || '').trim();
      if (!uid) return;
      const pag = Number(parseNumeroBRL_(p.valor_pago).toFixed(2));
      pagoAcumuladoPorUid[uid] = Number(((pagoAcumuladoPorUid[uid] || 0) + pag).toFixed(2));
      const dt = String(p.data_pagamento || '').trim();
      if (dt) dataPagPorUid[uid] = dt;
    };

    partsDaPrincipal.forEach(acumularPago_);
    partsSecundarias.forEach(p => {
      acumularPago_(p);
      const uid = String(p.id_usuario || '').trim();
      if (uid) {
        if (!idsPartSecPorUid[uid]) idsPartSecPorUid[uid] = [];
        idsPartSecPorUid[uid].push(String(p.id_participacao || '').trim());
      }
    });

    const mapaPrincipais = {};
    partsDaPrincipal.forEach(p => { mapaPrincipais[String(p.id_usuario).trim()] = p; });

    let totalCotas = Number(rodada.total_cotas || 0);
    let valorCota = Number(rodada.valor_cota || 0);
    const idPartFinalPorUid = {};

    if (Array.isArray(data.participantes)) {
      if (data.participantes.length === 0) {
        return { success: false, message: 'Selecione ao menos um participante na rodada.' };
      }
      totalCotas = data.participantes.reduce((acc, p) => acc + Number(p.fracao_cota || 0), 0);
      if (totalCotas <= 0 || Math.round(totalCotas * 100) % 100 !== 0) {
        return { success: false, message: `A soma das cotas deu ${totalCotas}. Ela precisa fechar um número inteiro.` };
      }
      valorCota = Number((valorTotalNum / totalCotas).toFixed(2));

      const idsMantidos = new Set();

      data.participantes.forEach((p, idx) => {
        const uid = String(p.id_usuario || '').trim();
        const fracao = Number(p.fracao_cota);
        if (!uid || fracao <= 0) return;
        idsMantidos.add(uid);

        const valorDevido = Number((valorCota * fracao).toFixed(2));
        const pagoTotal = Number((pagoAcumuladoPorUid[uid] || 0).toFixed(2));
        const dataPagFinal = pagoTotal > 0 ? (dataPagPorUid[uid] || '') : '';
        const novoStatus = pagoTotal >= valorDevido ? 'PAGO' : (pagoTotal > 0 ? 'PARCIAL' : 'PENDENTE');
        const existente = mapaPrincipais[uid];

        if (existente) {
          idPartFinalPorUid[uid] = String(existente.id_participacao);
          atualizarLinhaPorColunaChave_(SHEET_NAMES.PARTICIPACOES, 'id_participacao', existente.id_participacao, {
            fracao_cota: fracao,
            valor_devido: valorDevido,
            valor_pago: pagoTotal,
            status: novoStatus,
            data_pagamento: dataPagFinal
          });
        } else {
          const novoIdPart = `${idRodada}_P${Date.now()}_${idx + 1}`;
          idPartFinalPorUid[uid] = novoIdPart;
          appendObjetoNaAba_(SHEET_NAMES.PARTICIPACOES, {
            id_participacao: novoIdPart,
            id_rodada: idRodada,
            id_usuario: uid,
            nome_usuario: p.nome_usuario || '',
            fracao_cota: fracao,
            valor_devido: valorDevido,
            valor_pago: pagoTotal,
            status: novoStatus,
            data_pagamento: dataPagFinal,
            bolao_id: bolaoId
          });
        }
      });

      // Reatribui comprovantes de participações secundárias para a participação consolidada da rodada principal
      if (partsSecundarias.length > 0) {
        const compData = getSheetData(SHEET_NAMES.COMPROVANTES);
        const colIdPart = compData.headers.indexOf('id_participacao') + 1;
        if (colIdPart > 0) {
          const mapaRedirecionamento = {};
          Object.keys(idsPartSecPorUid).forEach(uid => {
            if (idPartFinalPorUid[uid]) {
              idsPartSecPorUid[uid].forEach(oldPid => {
                mapaRedirecionamento[oldPid] = idPartFinalPorUid[uid];
              });
            }
          });
          compData.rows.forEach(c => {
            const oldPid = String(c.id_participacao || '').trim();
            if (mapaRedirecionamento[oldPid]) {
              compData.sheet.getRange(c._rowIndex, colIdPart).setValue(mapaRedirecionamento[oldPid]);
            }
          });
        }
      }

      // Remove participações descartadas da principal + todas as participações das rodadas secundárias consolidadas
      const linhasRemoverPart = [
        ...partsDaPrincipal.filter(p => !idsMantidos.has(String(p.id_usuario).trim())),
        ...partsSecundarias
      ].sort((a, b) => b._rowIndex - a._rowIndex);

      linhasRemoverPart.forEach(p => partData.sheet.deleteRow(p._rowIndex));
    } else if (partsDaPrincipal.length > 0) {
      totalCotas = partsDaPrincipal.reduce((acc, p) => acc + Number(p.fracao_cota || 0), 0);
      if (totalCotas > 0) {
        valorCota = Number((valorTotalNum / totalCotas).toFixed(2));
        partsDaPrincipal.forEach(p => {
          const uid = String(p.id_usuario || '').trim();
          const valorDevido = Number((valorCota * Number(p.fracao_cota || 0)).toFixed(2));
          const pagoAtual = Number((pagoAcumuladoPorUid[uid] || Number(p.valor_pago) || 0).toFixed(2));
          const novoStatus = pagoAtual >= valorDevido ? 'PAGO' : (pagoAtual > 0 ? 'PARCIAL' : 'PENDENTE');
          atualizarLinhaPorColunaChave_(SHEET_NAMES.PARTICIPACOES, 'id_participacao', p.id_participacao, {
            valor_devido: valorDevido,
            valor_pago: pagoAtual,
            status: novoStatus
          });
        });
      }
      if (partsSecundarias.length > 0) {
        partsSecundarias
          .sort((a, b) => b._rowIndex - a._rowIndex)
          .forEach(p => partData.sheet.deleteRow(p._rowIndex));
      }
    }

    // Atualiza a rodada principal com todos os jogos, valor total consolidado e cotas recalculadas
    atualizarLinhaPorColunaChave_(SHEET_NAMES.RODADAS, 'id_rodada', idRodada, {
      descricao: descricaoFinal,
      valor_total: valorTotalNum,
      total_cotas: totalCotas,
      valor_cota: valorCota,
      status: statusFinal,
      concurso: infoConc.concursoInicio,
      concurso_fim: infoConc.concursoFim,
      concursos_json: infoConc.concursos.length > 0 ? JSON.stringify(infoConc.concursos) : '',
      data_bilhete: dataBilheteNorm,
      jogos_json: jogosJsonFinal
    });

    // Remove linhas duplicadas de rodadas secundárias agora consolidadas na principal
    if (rodadasSecundarias.length > 0) {
      const rodadasFresh = getSheetData(SHEET_NAMES.RODADAS);
      rodadasFresh.rows
        .filter(r => idsSecundariosSet.has(String(r.id_rodada || '').trim()) && pertenceAoBolao(r, bolaoId))
        .sort((a, b) => b._rowIndex - a._rowIndex)
        .forEach(r => rodadasFresh.sheet.deleteRow(r._rowIndex));
    }

    return {
      success: true,
      consolidada: rodadasSecundarias.length > 0,
      message: 'Rodada, jogos e cotas atualizados com sucesso!'
    };
  } finally {
    lock.releaseLock();
  }
}

function handleExcluirRodada(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const bolaoId = resolverBolaoId(data.bolao_id);
    if (!ehAdminDoBolao(data.adminId || data.id_usuario, bolaoId)) {
      return { success: false, message: 'Acesso negado. Apenas admin deste bolão exclui rodadas.' };
    }

    const idsAlvo = normalizarIdsGrupo_(data.id_rodada, data.ids_grupo);
    if (idsAlvo.length === 0) return { success: false, message: 'ID da rodada não informado.' };
    const idsAlvoSet = new Set(idsAlvo);

    const rodadasData = getSheetData(SHEET_NAMES.RODADAS);
    const rodadasRemover = rodadasData.rows
      .filter(r => idsAlvoSet.has(String(r.id_rodada || '').trim()) && pertenceAoBolao(r, bolaoId))
      .sort((a, b) => b._rowIndex - a._rowIndex);

    if (rodadasRemover.length === 0) {
      return { success: false, message: 'Rodada não encontrada neste bolão.' };
    }

    const idsValidadosSet = new Set(rodadasRemover.map(r => String(r.id_rodada || '').trim()));

    const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
    const partsRemover = partData.rows
      .filter(p => idsValidadosSet.has(String(p.id_rodada || '').trim()))
      .sort((a, b) => b._rowIndex - a._rowIndex);

    const idsPartRemover = new Set(partsRemover.map(p => String(p.id_participacao || '').trim()));

    if (idsPartRemover.size > 0) {
      const compData = getSheetData(SHEET_NAMES.COMPROVANTES);
      const compsRemover = compData.rows
        .filter(c => idsPartRemover.has(String(c.id_participacao || '').trim()))
        .sort((a, b) => b._rowIndex - a._rowIndex);
      compsRemover.forEach(c => compData.sheet.deleteRow(c._rowIndex));
    }

    partsRemover.forEach(p => partData.sheet.deleteRow(p._rowIndex));
    rodadasRemover.forEach(r => rodadasData.sheet.deleteRow(r._rowIndex));

    return { success: true, message: 'Rodada excluída com sucesso.' };
  } finally {
    lock.releaseLock();
  }
}

function handleEditarParticipacao(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const bolaoId = resolverBolaoId(data.bolao_id);
    if (!ehAdminDoBolao(data.adminId || data.id_usuario, bolaoId)) {
      return { success: false, message: 'Acesso negado. Apenas admin deste bolão edita pagamentos.' };
    }

    const idPart = String(data.id_participacao || '').trim();
    if (!idPart) return { success: false, message: 'ID da participação não informado.' };

    const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
    const target = partData.rows.find(p => String(p.id_participacao || '').trim() === idPart);
    if (!target || !pertenceAoBolao(target, bolaoId)) {
      return { success: false, message: 'Participação não encontrada neste bolão.' };
    }

    const novaFracao = data.hasOwnProperty('fracao_cota') ? Number(data.fracao_cota) : Number(target.fracao_cota || 0);
    const novoDevido = data.hasOwnProperty('valor_devido')
      ? Number(parseNumeroBRL_(data.valor_devido).toFixed(2))
      : Number(target.valor_devido || 0);
    const novoPago = data.hasOwnProperty('valor_pago')
      ? Number(parseNumeroBRL_(data.valor_pago).toFixed(2))
      : Number(target.valor_pago || 0);

    if (novaFracao < 0 || novoDevido < 0 || novoPago < 0) {
      return { success: false, message: 'Os valores numéricos não podem ser negativos.' };
    }

    const statusInformado = String(data.status || 'AUTO').trim().toUpperCase();
    let statusFinal;
    if (['PENDENTE', 'PARCIAL', 'PAGO'].indexOf(statusInformado) >= 0) {
      statusFinal = statusInformado;
    } else {
      statusFinal = novoPago >= novoDevido && novoDevido > 0
        ? 'PAGO'
        : (novoPago > 0 ? 'PARCIAL' : 'PENDENTE');
    }

    let dataPagFinal = data.hasOwnProperty('data_pagamento')
      ? String(data.data_pagamento || '').trim()
      : String(target.data_pagamento || '').trim();

    if (statusFinal === 'PENDENTE' && novoPago === 0) {
      dataPagFinal = '';
    } else if (novoPago > 0 && !dataPagFinal) {
      dataPagFinal = formatarDataHoraBR_();
    }

    atualizarLinhaPorColunaChave_(SHEET_NAMES.PARTICIPACOES, 'id_participacao', idPart, {
      fracao_cota: novaFracao,
      valor_devido: novoDevido,
      valor_pago: novoPago,
      status: statusFinal,
      data_pagamento: dataPagFinal
    });

    if (isVerdadeiro_(data.estornar_comprovantes)) {
      const compData = getSheetData(SHEET_NAMES.COMPROVANTES);
      const remover = compData.rows
        .filter(c => String(c.id_participacao || '').trim() === idPart)
        .sort((a, b) => b._rowIndex - a._rowIndex);
      remover.forEach(c => compData.sheet.deleteRow(c._rowIndex));
    }

    return { success: true, message: 'Pagamento atualizado com sucesso!' };
  } finally {
    lock.releaseLock();
  }
}

function handleRegistrarPagamento({
  bolao_id,
  adminId,
  id_participacao,
  id_usuario,
  id_transacao,
  valor_pago,
  metodo,
  arquivo_base64,
  arquivo_nome,
  arquivo_mime
}) {
  const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
  const target = metodo === 'MANUAL'
    ? partData.rows.find(p => String(p.id_participacao) === String(id_participacao))
    : partData.rows.find(p => String(p.id_participacao) === String(id_participacao) && String(p.id_usuario) === String(id_usuario));

  if (!target) {
    return { success: false, message: 'Participação não encontrada.' };
  }

  const bolaoIdDaPart = resolverBolaoId(target.bolao_id);
  if (bolao_id && String(bolao_id).trim() !== bolaoIdDaPart) {
    return { success: false, message: 'Esta participação não pertence ao bolão ativo.' };
  }

  const bolaoIdFinal = bolaoIdDaPart;

  if (metodo === 'MANUAL') {
    if (!ehAdminDoBolao(adminId, bolaoIdFinal)) {
      return { success: false, message: 'Apenas o administrador deste bolão pode realizar baixa manual.' };
    }
  } else {
    const acesso = verificarAcessoBolao(id_usuario, bolaoIdFinal);
    if (!acesso.permitido) {
      return { success: false, message: acesso.message };
    }
  }

  const compData = getSheetData(SHEET_NAMES.COMPROVANTES);

  if (metodo !== 'MANUAL') {
    const txLimpa = String(id_transacao || '').trim().toUpperCase();
    if (!txLimpa) {
      return { success: false, message: 'ID da transação não identificado no comprovante.' };
    }
    const jaExiste = compData.rows.some(c => String(c.id_transacao).trim().toUpperCase() === txLimpa);
    if (jaExiste) {
      return { success: false, message: 'Este comprovante (ID ' + txLimpa + ') já foi utilizado anteriormente!' };
    }
  }

  const bolaoAtual = obterBolaoPorId(bolaoIdFinal);

  let linkComprovante = '';
  if (arquivo_base64) {
    linkComprovante = salvarComprovanteNoDrive(
      arquivo_base64,
      arquivo_nome,
      arquivo_mime,
      id_participacao,
      id_usuario,
      bolaoAtual.pasta_drive
    );
  }

  const devido = Number(parseNumeroBRL_(target.valor_devido).toFixed(2));
  const pagoAtual = Number(parseNumeroBRL_(target.valor_pago).toFixed(2));
  const novoPago = Number((pagoAtual + parseNumeroBRL_(valor_pago)).toFixed(2));
  const dataAgora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  const novoStatus = novoPago >= devido ? 'PAGO' : 'PARCIAL';

  partData.sheet.getRange(target._rowIndex, 7).setValue(novoPago);
  partData.sheet.getRange(target._rowIndex, 8).setValue(novoStatus);
  partData.sheet.getRange(target._rowIndex, 9).setValue(dataAgora);

  compData.sheet.appendRow([
    id_transacao || ('MANUAL_' + new Date().getTime()),
    id_participacao,
    target.id_usuario,
    Number(parseNumeroBRL_(valor_pago).toFixed(2)),
    dataAgora,
    metodo || 'OCR',
    linkComprovante,
    bolaoIdFinal
  ]);

  const valPagNum = Number(parseNumeroBRL_(valor_pago).toFixed(2));
  const origemReg = metodo === 'MANUAL' ? 'baixa manual' : 'comprovante';
  notificarTodosMembrosDoBolao_(
    bolaoIdFinal,
    `💸 Pagamento confirmado — ${bolaoAtual.nome}`,
    `${String(target.nome_usuario || target.id_usuario).trim()} registrou pagamento de ${formatBRLGas_(valPagNum)} (${origemReg} • status: ${novoStatus}).`
  );

  return {
    success: true,
    message: 'Pagamento registrado com sucesso! Status: ' + novoStatus,
    link_comprovante: linkComprovante
  };
}

function handleRegistrarPagamentoOuCredito(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    inicializarPlanilha();
    const bolaoId = resolverBolaoId(data.bolao_id);
    const uid = String(data.id_usuario || '').trim();
    const acesso = verificarAcessoBolao(uid, bolaoId);
    if (!acesso.permitido) {
      return { success: false, message: acesso.message };
    }

    const valorTotal = Number(parseNumeroBRL_(data.valor_pago).toFixed(2));
    if (valorTotal <= 0) {
      return { success: false, message: 'Informe um valor maior que R$ 0,00.' };
    }

    const metodo = String(data.metodo || 'MANUAL_USUARIO').trim().toUpperCase();
    const txLimpa = String(data.id_transacao || '').trim().toUpperCase();
    const obsLimpa = String(data.observacao || '').trim();

    if (txLimpa) {
      const comps = getSheetData(SHEET_NAMES.COMPROVANTES).rows;
      const creds = getSheetData(SHEET_NAMES.CREDITOS).rows;
      const dupComp = comps.some(c => {
        const cur = String(c.id_transacao || '').trim().toUpperCase();
        return cur === txLimpa || cur.indexOf(txLimpa + '_P') === 0;
      });
      const dupCred = creds.some(c => {
        const cur = String(c.id_transacao || '').trim().toUpperCase();
        return cur === txLimpa || cur === (txLimpa + '_CRED');
      });
      if (dupComp || dupCred) {
        return {
          success: false,
          message: 'Este comprovante (ID ' + txLimpa + ') já foi registrado anteriormente!'
        };
      }
    }

    const bolaoAtual = obterBolaoPorId(bolaoId);
    let linkComprovante = '';
    if (data.arquivo_base64) {
      const tagDrive = data.id_participacao ? String(data.id_participacao) : ('CRED_' + bolaoId);
      linkComprovante = salvarComprovanteNoDrive(
        data.arquivo_base64,
        data.arquivo_nome,
        data.arquivo_mime,
        tagDrive,
        uid,
        bolaoAtual.pasta_drive
      );
    }

    const dataInf = String(data.data_pagamento || '').trim();
    const dataNorm = normalizarDataBilhete_(dataInf) || dataInf;
    const dataAgora = dataNorm || formatarDataHoraBR_();

    const partData = getSheetData(SHEET_NAMES.PARTICIPACOES);
    const minhasAbertas = partData.rows
      .filter(p => {
        if (!pertenceAoBolao(p, bolaoId)) return false;
        if (String(p.id_usuario || '').trim() !== uid) return false;
        const dev = parseNumeroBRL_(p.valor_devido);
        const pag = parseNumeroBRL_(p.valor_pago);
        return Number((dev - pag).toFixed(2)) > 0;
      });

    const prefId = String(data.id_participacao || '').trim();
    if (prefId) {
      const idxPref = minhasAbertas.findIndex(p => String(p.id_participacao) === prefId);
      if (idxPref > 0) {
        const [pref] = minhasAbertas.splice(idxPref, 1);
        minhasAbertas.unshift(pref);
      }
    }

    let valorRestante = valorTotal;
    let totalAplicadoPendencias = 0;
    let pendenciasAtualizadas = 0;

    minhasAbertas.forEach((p, idx) => {
      if (valorRestante <= 0) return;
      const dev = Number(parseNumeroBRL_(p.valor_devido).toFixed(2));
      const pag = Number(parseNumeroBRL_(p.valor_pago).toFixed(2));
      const saldo = Math.max(0, Number((dev - pag).toFixed(2)));
      if (saldo <= 0) return;

      const aplicar = Math.min(valorRestante, saldo);
      const novoPago = Number((pag + aplicar).toFixed(2));
      const novoStatus = novoPago >= dev ? 'PAGO' : 'PARCIAL';

      atualizarLinhaPorColunaChave_(SHEET_NAMES.PARTICIPACOES, 'id_participacao', p.id_participacao, {
        valor_pago: novoPago,
        status: novoStatus,
        data_pagamento: dataAgora
      });

      const txReg = txLimpa
        ? (pendenciasAtualizadas === 0 ? txLimpa : `${txLimpa}_P${idx + 1}`)
        : `${metodo}_${Date.now()}_${idx + 1}`;

      appendObjetoNaAba_(SHEET_NAMES.COMPROVANTES, {
        id_transacao: txReg,
        id_participacao: p.id_participacao,
        id_usuario: uid,
        valor_validado: aplicar,
        data_hora: dataAgora,
        metodo: metodo,
        link_comprovante: linkComprovante,
        bolao_id: bolaoId
      });

      totalAplicadoPendencias = Number((totalAplicadoPendencias + aplicar).toFixed(2));
      valorRestante = Math.max(0, Number((valorRestante - aplicar).toFixed(2)));
      pendenciasAtualizadas += 1;
    });

    let creditoCriado = 0;
    if (valorRestante > 0) {
      creditoCriado = valorRestante;
      const idCredito = 'CRED_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const txCred = txLimpa
        ? (totalAplicadoPendencias > 0 ? `${txLimpa}_CRED` : txLimpa)
        : idCredito;

      const obsFinal = obsLimpa || (
        totalAplicadoPendencias > 0
          ? `Excedente de pagamento (total transferido ${formatBRLGas_(valorTotal)})`
          : (metodo === 'OCR' ? 'Crédito antecipado via comprovante' : 'Crédito antecipado (cadastro manual)')
      );

      appendObjetoNaAba_(SHEET_NAMES.CREDITOS, {
        id_credito: idCredito,
        bolao_id: bolaoId,
        id_usuario: uid,
        nome_usuario: String((acesso.user && acesso.user.nome) || uid),
        valor_original: creditoCriado,
        valor_disponivel: creditoCriado,
        data_hora: dataAgora,
        metodo: metodo,
        id_transacao: txCred,
        link_comprovante: linkComprovante,
        observacao: obsFinal
      });
    }

    let msg;
    let tituloPushTodos;
    let detalhePushTodos;
    const nomePagador = String((acesso.user && acesso.user.nome) || uid).trim();
    const origemPush = metodo === 'OCR' ? 'comprovante' : 'cadastro manual';

    if (totalAplicadoPendencias > 0 && creditoCriado > 0) {
      msg = `Registrado! ${formatBRLGas_(totalAplicadoPendencias)} abatido em ${pendenciasAtualizadas} pendência(s) e ${formatBRLGas_(creditoCriado)} salvo como crédito disponível!`;
      tituloPushTodos = `💸 Pagamento + Depósito — ${bolaoAtual.nome}`;
      detalhePushTodos = `${nomePagador} registrou ${formatBRLGas_(valorTotal)} (${origemPush}): ${formatBRLGas_(totalAplicadoPendencias)} em ${pendenciasAtualizadas} pendência(s) e ${formatBRLGas_(creditoCriado)} de crédito.`;
    } else if (totalAplicadoPendencias > 0) {
      msg = `Pagamento de ${formatBRLGas_(totalAplicadoPendencias)} registrado em ${pendenciasAtualizadas} pendência(s)!`;
      tituloPushTodos = `💸 Pagamento confirmado — ${bolaoAtual.nome}`;
      detalhePushTodos = `${nomePagador} pagou ${formatBRLGas_(totalAplicadoPendencias)} (${origemPush}) em ${pendenciasAtualizadas} pendência(s).`;
    } else {
      msg = `Crédito de ${formatBRLGas_(creditoCriado)} adicionado! Será descontado automaticamente nas próximas rodadas.`;
      tituloPushTodos = `💰 Depósito registrado — ${bolaoAtual.nome}`;
      detalhePushTodos = `${nomePagador} depositou ${formatBRLGas_(creditoCriado)} de crédito antecipado (${origemPush}).`;
    }

    notificarTodosMembrosDoBolao_(bolaoId, tituloPushTodos, detalhePushTodos);

    return {
      success: true,
      message: msg,
      valor_pendencias: totalAplicadoPendencias,
      valor_credito: creditoCriado,
      link_comprovante: linkComprovante
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAtualizarConfigPix({ adminId, bolao_id, nome_recebedor, chave_pix }) {
  const bolaoId = resolverBolaoId(bolao_id);
  if (!ehAdminDoBolao(adminId, bolaoId)) {
    return { success: false, message: 'Apenas admin deste bolão pode alterar o Pix.' };
  }

  const nomeLimpo = String(nome_recebedor || '').trim();
  const chaveLimpa = String(chave_pix || '').trim();
  if (!nomeLimpo || !chaveLimpa) {
    return { success: false, message: 'Informe o Nome do Recebedor e a Chave Pix.' };
  }

  const boloesData = getSheetData(SHEET_NAMES.BOLOES);
  const alvo = boloesData.rows.find(b => String(b.bolao_id).trim() === bolaoId);

  if (!alvo) {
    return { success: false, message: 'Bolão não encontrado na aba Boloes. Execute migrarParaMultiBolao() primeiro.' };
  }

  boloesData.sheet.getRange(alvo._rowIndex, 6).setValue(nomeLimpo);
  boloesData.sheet.getRange(alvo._rowIndex, 7).setValue(chaveLimpa);

  return {
    success: true,
    message: 'Dados Pix atualizados com sucesso para ' + (alvo.nome || bolaoId) + '!',
    configPix: {
      NOME_RECEBEDOR: nomeLimpo,
      CHAVE_PIX: chaveLimpa,
      URL_PORTAL: CONFIG_BOLAO.URL_PORTAL
    }
  };
}

function handleCadastrarUsuario({ atorId, bolao_id, idUsuarioAlvo, nome, nomeComprovante, telefone, senha }) {
  const bolaoId = resolverBolaoId(bolao_id);
  const userData = getSheetData(SHEET_NAMES.USUARIOS);
  const ator = userData.rows.find(u => u.id_usuario === atorId);
  if (!ator) return { success: false, message: 'Usuário solicitante não encontrado.' };

  const atorAdmin = ehAdminDoBolao(atorId, bolaoId);

  if (idUsuarioAlvo) {
    const alvo = userData.rows.find(u => u.id_usuario === idUsuarioAlvo);
    if (!alvo) return { success: false, message: 'Usuário selecionado não encontrado.' };
    if (!atorAdmin && ator.id_usuario !== idUsuarioAlvo) {
      return { success: false, message: 'Sem permissão para alterar outro usuário.' };
    }

    const novoNomeComp = String(nomeComprovante || alvo.nome_comprovante || alvo.nome).trim();
    userData.sheet.getRange(alvo._rowIndex, 3).setValue(novoNomeComp);
    if (atorAdmin) {
      if (nome) userData.sheet.getRange(alvo._rowIndex, 2).setValue(String(nome).trim());
      if (telefone) userData.sheet.getRange(alvo._rowIndex, 4).setValue(normalizarTelefone(telefone));
      if (senha) userData.sheet.getRange(alvo._rowIndex, 5).setValue(String(senha).trim());
    }

    return { success: true, message: 'Dados atualizados para ' + alvo.nome + '!' };
  }

  if (!atorAdmin) {
    return { success: false, message: 'Apenas admin pode criar novos usuários.' };
  }

  const telNorm = normalizarTelefone(telefone);
  if (!telNorm) {
    return { success: false, message: 'Telefone inválido.' };
  }

  const existente = userData.rows.find(u => normalizarTelefone(u.telefone) === telNorm);
  const dataAgora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const membrosData = getSheetData(SHEET_NAMES.MEMBROS_BOLAO);

  let idFinal;
  if (existente) {
    idFinal = existente.id_usuario;
  } else {
    idFinal = 'U' + (userData.rows.length + 1).toString().padStart(2, '0');
    const nomeCompFinal = String(nomeComprovante || nome).trim();

    userData.sheet.appendRow([
      idFinal,
      String(nome).trim(),
      nomeCompFinal,
      telNorm,
      String(senha || '1234').trim(),
      'user',
      'SIM',
      'ONESIGNAL:mega_' + idFinal,
      'NAO'
    ]);
  }

  const jaVinculado = membrosData.rows.some(m =>
    String(m.bolao_id).trim() === bolaoId &&
    String(m.id_usuario).trim() === idFinal
  );

  if (!jaVinculado) {
    membrosData.sheet.appendRow([
      `${bolaoId}_${idFinal}`,
      bolaoId,
      idFinal,
      telNorm,
      'participante',
      'APROVADO',
      dataAgora,
      dataAgora,
      atorId,
      1
    ]);
  }

  return {
    success: true,
    message: existente
      ? `Usuário ${existente.nome} já existia e foi vinculado a este bolão!`
      : `Usuário cadastrado: ${nome}`
  };
}

function handleAtualizarNomeComprovante({ atorId, bolao_id, id_usuario, novo_nome_comprovante }) {
  const bolaoId = resolverBolaoId(bolao_id);
  const userData = getSheetData(SHEET_NAMES.USUARIOS);
  const ator = userData.rows.find(u => u.id_usuario === atorId);
  const alvo = userData.rows.find(u => u.id_usuario === id_usuario);

  if (!ator || !alvo) return { success: false, message: 'Usuário não encontrado.' };
  if (!ehAdminDoBolao(atorId, bolaoId) && ator.id_usuario !== id_usuario) {
    return { success: false, message: 'Sem permissão para atualizar este nome de comprovante.' };
  }

  const limpo = String(novo_nome_comprovante || '').trim();
  if (!limpo) return { success: false, message: 'Nome do comprovante inválido.' };

  userData.sheet.getRange(alvo._rowIndex, 3).setValue(limpo);
  return { success: true, message: 'Nome do comprovante atualizado para: ' + limpo };
}

function handleSugerirNomeComprovante({ id_usuario, textoReferencia }) {
  const userData = getSheetData(SHEET_NAMES.USUARIOS);
  const alvo = userData.rows.find(u => u.id_usuario === id_usuario);
  if (!alvo) return { success: false, message: 'Usuário não encontrado.' };

  const baseNome = alvo.nome_comprovante || alvo.nome;
  const score = calcularSimilaridadeNome(baseNome, textoReferencia);

  const sugestao = textoReferencia && String(textoReferencia).trim()
    ? String(textoReferencia).trim().toUpperCase()
    : normalizarTextoNome(alvo.nome);

  return {
    success: true,
    id_usuario: alvo.id_usuario,
    nome_cadastrado: alvo.nome,
    nome_comprovante_atual: alvo.nome_comprovante || '',
    sugestao_nome_comprovante: sugestao,
    similaridade: score
  };
}

function handleSalvarPushSubscription({ id_usuario, subscriptionJson }) {
  const userData = getSheetData(SHEET_NAMES.USUARIOS);
  const target = userData.rows.find(u => u.id_usuario === id_usuario);
  if (!target) return { success: false, message: 'Usuário não encontrado.' };

  userData.sheet.getRange(target._rowIndex, 8).setValue(subscriptionJson);
  return { success: true, message: 'Notificações push ativadas neste dispositivo.' };
}

// =========================================================================
// BUSCA AUTOMÁTICA DE RESULTADOS DA MEGA-SENA + CONFERÊNCIA POR BOLÃO
// =========================================================================
function buscarResultadoMegaAPI(concursoEspecifico) {
  const sufixo = concursoEspecifico ? String(concursoEspecifico).replace(/\D/g, '') : '';
  const fontes = [
    {
      nome: 'LoteriasCaixaAPI',
      url: 'https://loteriascaixa-api.herokuapp.com/api/megasena/' + (sufixo || 'latest')
    },
    {
      nome: 'CaixaOficial',
      url: 'https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/' + sufixo
    }
  ];

  for (let i = 0; i < fontes.length; i++) {
    try {
      const resp = UrlFetchApp.fetch(fontes[i].url, {
        method: 'get',
        muteHttpExceptions: true,
        headers: { Accept: 'application/json' }
      });
      if (resp.getResponseCode() !== 200) continue;

      const json = JSON.parse(resp.getContentText());
      const concurso = json.concurso || json.numero;
      const dezenasRaw = json.dezenas || json.listaDezenas;
      if (!concurso || !Array.isArray(dezenasRaw) || dezenasRaw.length < 6) continue;

      const premiacoesRaw = json.premiacoes || json.listaRateioPremio || [];
      const premiacoes = premiacoesRaw.map(p => ({
        descricao: p.descricao || p.descricaoFaixa || '',
        ganhadores: Number(p.ganhadores || p.numeroDeGanhadores || 0),
        valorPremio: Number(p.valorPremio || 0)
      }));

      return {
        concurso: String(concurso),
        data_apuracao: json.data || json.dataApuracao || '',
        dezenas: dezenasRaw.map(d => String(d).padStart(2, '0')),
        acumulou: Boolean(json.acumulou !== undefined ? json.acumulou : json.acumulado),
        valor_estimado_proximo: Number(json.valorEstimadoProximoConcurso || 0),
        data_proximo: json.dataProximoConcurso || '',
        premiacoes
      };
    } catch (_) {
      // Tenta a próxima fonte automaticamente
    }
  }
  return null;
}

function conferirJogosDoConcurso(concursoStr, dezenasSorteadas, bolaoIdOpcional) {
  const concAlvo = String(concursoStr || '').replace(/\D/g, '');
  if (!concAlvo) return null;

  const rodadas = getSheetData(SHEET_NAMES.RODADAS).rows;
  const rodadasDoConcurso = rodadas.filter(r => {
    if (bolaoIdOpcional && !pertenceAoBolao(r, bolaoIdOpcional)) return false;
    return rodadaContemConcurso_(r, concAlvo);
  });

  if (rodadasDoConcurso.length === 0) return null;

  const setSorteadas = new Set(dezenasSorteadas.map(d => String(d).padStart(2, '0')));
  let totalJogos = 0;
  let senas = 0;
  let quinas = 0;
  let quadras = 0;
  let maxAcertos = 0;

  rodadasDoConcurso.forEach(r => {
    const jogos = parseJsonSeguro(r.jogos_json, []);
    jogos.forEach(jogo => {
      totalJogos += 1;
      const acertos = jogo.filter(n => setSorteadas.has(String(n).padStart(2, '0'))).length;
      if (acertos > maxAcertos) maxAcertos = acertos;
      if (acertos >= 6) senas += 1;
      else if (acertos === 5) quinas += 1;
      else if (acertos === 4) quadras += 1;
    });
  });

  if (totalJogos === 0) return null;
  return { totalJogos, senas, quinas, quadras, maxAcertos };
}

function enviarPushOneSignal(externalIds, titulo, corpo) {
  const appId = String(CONFIG_BOLAO.ONESIGNAL_APP_ID || '').trim();
  const apiKey = String(CONFIG_BOLAO.ONESIGNAL_API_KEY || '').trim();
  if (!appId || !apiKey) {
    return { ok: false, motivo: 'CONFIG', message: 'Credenciais OneSignal não configuradas no GAS.' };
  }
  if (!externalIds || externalIds.length === 0) {
    return { ok: false, motivo: 'DESTINATARIO', message: 'Nenhum destinatário informado.' };
  }

  const authHeader = apiKey.indexOf('os_v2_') === 0 ? ('Key ' + apiKey) : ('Basic ' + apiKey);

  let resp;
  try {
    resp = UrlFetchApp.fetch('https://api.onesignal.com/notifications', {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      headers: {
        Authorization: authHeader,
        Accept: 'application/json'
      },
      payload: JSON.stringify({
        app_id: appId,
        target_channel: 'push',
        include_aliases: {
          external_id: externalIds
        },
        headings: { en: titulo, pt: titulo },
        contents: { en: corpo, pt: corpo },
        url: CONFIG_BOLAO.URL_PORTAL
      })
    });
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      motivo: 'REDE',
      message: 'Erro de ligação ao OneSignal: ' + (err && err.message ? err.message : String(err))
    };
  }

  const code = resp.getResponseCode();
  const body = resp.getContentText();
  const parsed = parseJsonSeguro(body, {});

  if (code < 200 || code >= 300) {
    const errTxt = Array.isArray(parsed.errors)
      ? parsed.errors.join('; ')
      : (parsed.errors ? JSON.stringify(parsed.errors) : body.substring(0, 220));
    return {
      ok: false,
      statusCode: code,
      motivo: (code === 401 || code === 403) ? 'AUTH' : 'HTTP_ERROR',
      body: body,
      message: `HTTP ${code}: ${errTxt || 'Erro rejeitado pelo OneSignal.'}`
    };
  }

  const notifId = String(parsed.id || '').trim();
  const temInvalidAliases = Boolean(parsed.errors && parsed.errors.invalid_aliases);
  if (!notifId) {
    const motivoSemSub = temInvalidAliases
      ? `Sem subscrição Push ativa no OneSignal para ${externalIds.join(', ')}.`
      : (parsed.errors ? JSON.stringify(parsed.errors) : 'Nenhum dispositivo subscrito para receber este aviso.');
    return {
      ok: false,
      statusCode: code,
      motivo: 'SEM_SUBSCRICAO',
      body: body,
      message: motivoSemSub
    };
  }

  return {
    ok: true,
    statusCode: code,
    notificationId: notifId,
    body: body
  };
}

function obterExternalIdsAdminsDoBolao_(bolaoId) {
  const bId = resolverBolaoId(bolaoId);
  const usuariosAtivos = getSheetData(SHEET_NAMES.USUARIOS).rows
    .filter(u => usuarioAtivo_(u.ativo) && String(u.id_usuario || '').trim() !== '');

  const ativosSet = new Set(usuariosAtivos.map(u => String(u.id_usuario).trim()));
  const adminsIds = new Set();

  // Todos os Super Admins ativos recebem alertas administrativos
  usuariosAtivos.forEach(u => {
    if (ehSuperAdmin(u)) {
      adminsIds.add(String(u.id_usuario).trim());
    }
  });

  // Todos os admins aprovados deste bolão específico
  getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows.forEach(m => {
    const uid = String(m.id_usuario || '').trim();
    if (!uid || !ativosSet.has(uid)) return;
    if (String(m.bolao_id || '').trim() !== bId) return;
    if (String(m.status_membro || '').trim().toUpperCase() !== 'APROVADO') return;
    if (String(m.papel || '').trim().toLowerCase() === 'admin_bolao') {
      adminsIds.add(uid);
    }
  });

  return [...adminsIds].map(uid => 'mega_' + uid);
}

function notificarAdminsDoBolao_(bolaoId, titulo, corpo) {
  try {
    const externalIds = obterExternalIdsAdminsDoBolao_(bolaoId);
    if (!externalIds || externalIds.length === 0) {
      return { ok: false, message: 'Nenhum administrador ativo encontrado para notificar.' };
    }
    return enviarPushOneSignal(externalIds, titulo, corpo);
  } catch (err) {
    Logger.log('Falha ao notificar admins do bolão: ' + (err && err.message ? err.message : String(err)));
    return { ok: false, message: err && err.message ? err.message : String(err) };
  }
}

function obterExternalIdsTodosMembrosDoBolao_(bolaoId) {
  const bId = resolverBolaoId(bolaoId);
  const usuariosAtivos = getSheetData(SHEET_NAMES.USUARIOS).rows
    .filter(u => usuarioAtivo_(u.ativo) && String(u.id_usuario || '').trim() !== '');

  const ativosSet = new Set(usuariosAtivos.map(u => String(u.id_usuario).trim()));
  const membrosTodos = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows;
  const destinatarios = new Set();

  if (membrosTodos.length > 0) {
    // Todos os membros aprovados deste bolão
    membrosTodos.forEach(m => {
      const uid = String(m.id_usuario || '').trim();
      if (!uid || !ativosSet.has(uid)) return;
      if (String(m.bolao_id || '').trim() !== bId) return;
      if (String(m.status_membro || '').trim().toUpperCase() === 'APROVADO') {
        destinatarios.add(uid);
      }
    });

    // Inclui também Super Admins ativos
    usuariosAtivos.forEach(u => {
      if (ehSuperAdmin(u)) {
        destinatarios.add(String(u.id_usuario).trim());
      }
    });
  } else if (bId === CONFIG_BOLAO.DEFAULT_BOLAO_ID) {
    usuariosAtivos.forEach(u => destinatarios.add(String(u.id_usuario).trim()));
  }

  return [...destinatarios].map(uid => 'mega_' + uid);
}

function notificarTodosMembrosDoBolao_(bolaoId, titulo, corpo) {
  try {
    const externalIds = obterExternalIdsTodosMembrosDoBolao_(bolaoId);
    if (!externalIds || externalIds.length === 0) {
      return { ok: false, message: 'Nenhum participante ativo encontrado para notificar.' };
    }
    return enviarPushOneSignal(externalIds, titulo, corpo);
  } catch (err) {
    Logger.log('Falha ao notificar membros do bolão: ' + (err && err.message ? err.message : String(err)));
    return { ok: false, message: err && err.message ? err.message : String(err) };
  }
}

function atualizarResultadosMegaSena(concursoEspecifico) {
  inicializarPlanilha();
  const resultado = buscarResultadoMegaAPI(concursoEspecifico);
  if (!resultado) {
    return { success: false, message: 'Não foi possível consultar o resultado da Mega-Sena agora.' };
  }

  const resData = getSheetData(SHEET_NAMES.RESULTADOS);
  const jaSalvo = resData.rows.some(r => String(r.concurso).trim() === resultado.concurso);

  if (jaSalvo) {
    return {
      success: true,
      novo: false,
      message: `Concurso ${resultado.concurso} já está atualizado na planilha.`,
      resultado
    };
  }

  const dezenasTxt = resultado.dezenas.join(' - ');

  resData.sheet.appendRow([
    resultado.concurso,
    resultado.data_apuracao,
    dezenasTxt,
    resultado.acumulou ? 'SIM' : 'NAO',
    resultado.valor_estimado_proximo,
    resultado.data_proximo,
    JSON.stringify(resultado.premiacoes || []),
    'SIM'
  ]);

  const boloesAtivos = getSheetData(SHEET_NAMES.BOLOES).rows
    .filter(b => String(b.status || 'ATIVO').toUpperCase() === 'ATIVO');

  const membrosAprovados = getSheetData(SHEET_NAMES.MEMBROS_BOLAO).rows
    .filter(m => String(m.status_membro).toUpperCase() === 'APROVADO');

  if (boloesAtivos.length > 0 && membrosAprovados.length > 0) {
    boloesAtivos.forEach(b => {
      const bId = String(b.bolao_id).trim();
      const bNome = String(b.nome || bId).trim();
      const idsDoBolao = [...new Set(
        membrosAprovados
          .filter(m => String(m.bolao_id).trim() === bId)
          .map(m => 'mega_' + m.id_usuario)
      )];

      if (idsDoBolao.length === 0) return;

      const conf = conferirJogosDoConcurso(resultado.concurso, resultado.dezenas, bId);
      let titulo = `🎱 [${bNome}] Mega-Sena ${resultado.concurso}`;
      let corpo = resultado.acumulou ? 'Acumulou! ' : 'Saiu ganhador na Sena! ';

      if (conf) {
        if (conf.senas > 0) {
          titulo = `🎉🚨 [${bNome}] FIZEMOS A SENA NO CONCURSO ${resultado.concurso}!`;
          corpo = `Dezenas: ${dezenasTxt}. Conferimos ${conf.totalJogos} jogo(s): ${conf.senas} SENA(S)! Abre o portal AGORA!`;
        } else if (conf.quinas > 0) {
          titulo = `🏆 [${bNome}] FIZEMOS QUINA! Concurso ${resultado.concurso}`;
          corpo = `Dezenas: ${dezenasTxt}. Nos ${conf.totalJogos} jogos: ${conf.quinas} Quina(s) e ${conf.quadras} Quadra(s)!`;
        } else if (conf.quadras > 0) {
          titulo = `🍀 [${bNome}] FIZEMOS QUADRA! Concurso ${resultado.concurso}`;
          corpo = `Dezenas: ${dezenasTxt}. Nos ${conf.totalJogos} jogos: ${conf.quadras} Quadra(s)!`;
        } else {
          corpo += `Dezenas: ${dezenasTxt}. Nos ${conf.totalJogos} jogos, máximo de ${conf.maxAcertos} acerto(s).`;
        }
      } else {
        corpo += `Dezenas sorteadas em ${resultado.data_apuracao}: ${dezenasTxt}.`;
      }

      enviarPushOneSignal(idsDoBolao, titulo, corpo);
    });
  } else {
    const conferencia = conferirJogosDoConcurso(resultado.concurso, resultado.dezenas);
    const usuariosAtivos = getSheetData(SHEET_NAMES.USUARIOS).rows
      .filter(u => usuarioAtivo_(u.ativo))
      .map(u => 'mega_' + u.id_usuario);

    let titulo = `🎱 Mega-Sena ${resultado.concurso}: ${dezenasTxt}`;
    let corpo = resultado.acumulou ? 'Acumulou! ' : 'Saiu ganhador na Sena! ';
    corpo += conferencia
      ? `Dezenas: ${dezenasTxt}. Máximo de ${conferencia.maxAcertos} acerto(s) em ${conferencia.totalJogos} jogo(s).`
      : `Dezenas sorteadas em ${resultado.data_apuracao}: ${dezenasTxt}.`;

    enviarPushOneSignal(usuariosAtivos, titulo, corpo);
  }

  return {
    success: true,
    novo: true,
    message: `Novo resultado gravado (Concurso ${resultado.concurso}: ${dezenasTxt}) e Push enviado!`,
    resultado
  };
}

function handleBuscarResultadoAgora({ adminId, bolao_id, concurso, concurso_fim, concursos }) {
  if (!ehAdminDoBolao(adminId, bolao_id)) {
    return { success: false, message: 'Apenas admin pode forçar a busca de resultados.' };
  }

  const infoConc = expandirConcursos_(concurso, concurso_fim, concursos);
  if (!infoConc.ok) {
    return { success: false, message: infoConc.message };
  }

  if (infoConc.concursos.length <= 1) {
    return atualizarResultadosMegaSena(infoConc.concursoInicio || '');
  }

  const gravados = [];
  const jaExistiam = [];
  const indisponiveis = [];

  infoConc.concursos.forEach(c => {
    const res = atualizarResultadosMegaSena(c);
    if (!res.success) indisponiveis.push(c);
    else if (res.novo) gravados.push(c);
    else jaExistiam.push(c);
  });

  const partes = [];
  if (gravados.length) partes.push(`Novos: ${gravados.join(', ')}`);
  if (jaExistiam.length) partes.push(`Já atualizados: ${jaExistiam.join(', ')}`);
  if (indisponiveis.length) partes.push(`Ainda sem resultado: ${indisponiveis.join(', ')}`);

  return {
    success: gravados.length > 0 || jaExistiam.length > 0,
    message: partes.join(' | ') || 'Nenhum resultado encontrado.',
    gravados,
    jaExistiam,
    indisponiveis
  };
}

function handleSalvarResultadoConcurso(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    inicializarPlanilha();
    const bolaoId = resolverBolaoId(data.bolao_id);
    if (!ehAdminDoBolao(data.adminId || data.id_usuario, bolaoId)) {
      return { success: false, message: 'Apenas administradores podem cadastrar ou editar resultados de concursos.' };
    }

    const concursoStr = String(data.concurso || '').replace(/\D/g, '');
    const concursoNum = parseInt(concursoStr, 10);
    if (!concursoStr || isNaN(concursoNum) || concursoNum <= 0) {
      return { success: false, message: 'Número do concurso inválido.' };
    }

    let dezenasArr = [];
    if (Array.isArray(data.dezenas)) {
      dezenasArr = data.dezenas;
    } else {
      dezenasArr = String(data.dezenas || '').match(/\d+/g) || [];
    }

    const unicas = [...new Set(
      dezenasArr
        .map(n => parseInt(String(n || '').replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n) && n >= 1 && n <= 60)
    )].sort((a, b) => a - b);

    if (unicas.length !== 6) {
      return {
        success: false,
        message: `Informe exatamente 6 dezenas únicas de 01 a 60 (recebidas: ${unicas.length}).`
      };
    }

    const dezenasFormatadas = unicas.map(n => String(n).padStart(2, '0'));
    const dezenasTxt = dezenasFormatadas.join(' - ');

    const dataApurRaw = String(data.data_apuracao || '').trim();
    const dataApuracao = normalizarDataBilhete_(dataApurRaw) || dataApurRaw;
    const dataProxRaw = String(data.data_proximo || '').trim();
    const dataProximo = normalizarDataBilhete_(dataProxRaw) || dataProxRaw;
    const acumulouStr = isVerdadeiro_(data.acumulou) ? 'SIM' : 'NAO';
    const valorProx = Number(parseNumeroBRL_(data.valor_estimado_proximo).toFixed(2));

    const resData = getSheetData(SHEET_NAMES.RESULTADOS);
    const existente = resData.rows.find(r => String(r.concurso || '').trim() === String(concursoNum));

    if (existente) {
      atualizarLinhaPorColunaChave_(SHEET_NAMES.RESULTADOS, 'concurso', existente.concurso, {
        data_apuracao: dataApuracao,
        dezenas: dezenasTxt,
        acumulou: acumulouStr,
        valor_estimado_proximo: valorProx,
        data_proximo: dataProximo
      });

      return {
        success: true,
        atualizado: true,
        message: `Resultado do concurso ${concursoNum} atualizado (${dezenasTxt})!`
      };
    }

    appendObjetoNaAba_(SHEET_NAMES.RESULTADOS, {
      concurso: String(concursoNum),
      data_apuracao: dataApuracao,
      dezenas: dezenasTxt,
      acumulou: acumulouStr,
      valor_estimado_proximo: valorProx,
      data_proximo: dataProximo,
      premiacoes_json: '[]',
      notificado_push: 'MANUAL'
    });

    return {
      success: true,
      atualizado: false,
      message: `Resultado do concurso ${concursoNum} salvo no histórico (${dezenasTxt})!`
    };
  } finally {
    lock.releaseLock();
  }
}

function handleExcluirResultadoConcurso(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    inicializarPlanilha();
    const bolaoId = resolverBolaoId(data.bolao_id);
    if (!ehAdminDoBolao(data.adminId || data.id_usuario, bolaoId)) {
      return { success: false, message: 'Apenas administradores podem excluir resultados do histórico.' };
    }

    const concursoStr = String(data.concurso || '').replace(/\D/g, '');
    if (!concursoStr) {
      return { success: false, message: 'Informe o número do concurso para excluir.' };
    }

    const resData = getSheetData(SHEET_NAMES.RESULTADOS);
    const alvo = resData.rows.find(r => String(r.concurso || '').trim() === concursoStr);
    if (!alvo) {
      return { success: false, message: `Concurso ${concursoStr} não encontrado no histórico.` };
    }

    resData.sheet.deleteRow(alvo._rowIndex);
    return {
      success: true,
      message: `Resultado do concurso ${concursoStr} removido do histórico.`
    };
  } finally {
    lock.releaseLock();
  }
}

function notificarDevedoresDoBolao_(bolao) {
  const dashboard = handleGetDashboard({ bolao_id: bolao.bolao_id, _internal: true });
  if (!dashboard.success) {
    return { ok: false, enviados: 0, falhas: 0, total: 0, detalhes: [], message: dashboard.message || 'Erro ao carregar dados do bolão.' };
  }

  const devedores = dashboard.devedoresAtuais || [];
  if (devedores.length === 0) {
    return { ok: true, enviados: 0, falhas: 0, total: 0, detalhes: [], message: 'Nenhum participante está devendo neste bolão.' };
  }

  let enviados = 0;
  let falhas = 0;
  const detalhes = [];

  devedores.forEach(dev => {
    const valorFormatado = Number(dev.divida_atual || 0).toFixed(2).replace('.', ',');
    const mensagem =
      `${dev.nome}, você tem R$ ${valorFormatado} em aberto no ${bolao.nome} (${dev.rodadas_pendentes} concurso(s)). ` +
      `Pix (${bolao.recebedor_nome}): ${bolao.chave_pix}`;

    try {
      const r = enviarPushOneSignal(
        ['mega_' + dev.id_usuario],
        `🍀 Cobrança — ${bolao.nome}`,
        mensagem
      );
      if (r && r.ok) {
        enviados += 1;
      } else {
        falhas += 1;
        detalhes.push(`${dev.nome}: ${(r && r.message) || 'falha desconhecida'}`);
      }
    } catch (err) {
      falhas += 1;
      detalhes.push(`${dev.nome}: ${err && err.message ? err.message : String(err)}`);
    }
  });

  return { ok: enviados > 0, enviados, falhas, total: devedores.length, detalhes };
}

function handleNotificarDevedoresAgora({ adminId, id_usuario, bolao_id }) {
  inicializarPlanilha();
  const bolaoId = resolverBolaoId(bolao_id);
  if (!ehAdminDoBolao(adminId || id_usuario, bolaoId)) {
    return { success: false, message: 'Apenas o administrador deste bolão pode disparar cobranças Push.' };
  }

  if (!CONFIG_BOLAO.ONESIGNAL_APP_ID || !CONFIG_BOLAO.ONESIGNAL_API_KEY) {
    return { success: false, message: 'Credenciais OneSignal não configuradas no Google Apps Script.' };
  }

  const bolao = obterBolaoPorId(bolaoId);
  const res = notificarDevedoresDoBolao_(bolao);

  if (res.total === 0) {
    return { success: true, enviados: 0, total: 0, message: 'Nenhum participante está devendo neste bolão.' };
  }

  const resumoDetalhes = (res.detalhes || []).slice(0, 3).join(' | ');

  if (res.enviados === 0) {
    return {
      success: false,
      enviados: 0,
      total: res.total,
      detalhes: res.detalhes || [],
      message: `Falha no envio Push pelo OneSignal (${resumoDetalhes || 'verifique a chave de API e as subscrições'}).`
    };
  }

  const avisoFalhas = res.falhas > 0
    ? ` (${res.falhas} não enviado(s): ${resumoDetalhes})`
    : '';
  return {
    success: true,
    enviados: res.enviados,
    falhas: res.falhas,
    total: res.total,
    detalhes: res.detalhes || [],
    message: `Notificação Push de cobrança enviada para ${res.enviados} de ${res.total} devedor(es) de "${bolao.nome}"!${avisoFalhas}`
  };
}

function notificarDevedoresDiario() {
  inicializarPlanilha();
  if (!CONFIG_BOLAO.ONESIGNAL_APP_ID || !CONFIG_BOLAO.ONESIGNAL_API_KEY) return;

  const boloesAtivos = getSheetData(SHEET_NAMES.BOLOES).rows
    .filter(b => String(b.status || 'ATIVO').toUpperCase() === 'ATIVO');

  const listaAlvo = boloesAtivos.length > 0
    ? boloesAtivos.map(b => obterBolaoPorId(b.bolao_id))
    : [obterBolaoPorId(CONFIG_BOLAO.DEFAULT_BOLAO_ID)];

  listaAlvo.forEach(bolao => {
    notificarDevedoresDoBolao_(bolao);
  });
}

function getSheetObjects_(nomeAba) {
  return getSheetData(nomeAba).rows;
}

function listarMeusBoloes(idUsuario) {
  const uid = String(idUsuario || '').trim();
  if (!uid) return { ok: false, boloes: [] };
  const user = getSheetObjects_(SHEET_NAMES.USUARIOS).find(u =>
    String(u.id_usuario || '').trim() === uid && usuarioAtivo_(u.ativo)
  );
  if (!user) return { ok: false, boloes: [] };
  return { ok: true, boloes: listarBoloesDoUsuario(user) };
}

// =========================================================================
// FASE 3 — UTILITÁRIOS DE TELEFONE, CONVITE E ESCRITA POR CABEÇALHO
// =========================================================================
function normalizarTelefoneFase3_(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.indexOf('55') === 0) {
    d = d.slice(2);
  }
  return d;
}

function extrairPrimeiroNome_(nomeCompleto) {
  const partes = String(nomeCompleto || '').trim().split(/\s+/).filter(Boolean);
  return partes.length ? partes[0] : 'Participante';
}

function normalizarNomeComprovante_(nome) {
  return String(nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatarDataHoraBR_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
}

function buscarBolaoPorConvite_(codigoConvite) {
  const codigo = String(codigoConvite || '').trim().toUpperCase();
  if (!codigo) return null;
  const boloes = getSheetObjects_('Boloes');
  return boloes.find(b => String(b.codigo_convite || '').trim().toUpperCase() === codigo) || null;
}

function isVerdadeiro_(val) {
  if (val === true) return true;
  const s = String(val || '').trim().toUpperCase();
  return s === 'TRUE' || s === 'SIM' || s === '1' || s === 'ATIVO';
}

function appendObjetoNaAba_(nomeAba, dadosObj) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(nomeAba);
  if (!sheet) throw new Error('Aba não encontrada: ' + nomeAba);

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const novaLinha = headers.map(h => (dadosObj.hasOwnProperty(h) ? dadosObj[h] : ''));
  sheet.appendRow(novaLinha);
}

function atualizarLinhaPorColunaChave_(nomeAba, colunaChave, valorChave, atualizacoesObj) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(nomeAba);
  if (!sheet) throw new Error('Aba não encontrada: ' + nomeAba);

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return false;

  const headers = values[0].map(h => String(h || '').trim());
  const idxChave = headers.indexOf(colunaChave);
  if (idxChave < 0) return false;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idxChave]) === String(valorChave)) {
      Object.keys(atualizacoesObj).forEach(col => {
        const idxCol = headers.indexOf(col);
        if (idxCol >= 0) {
          sheet.getRange(i + 1, idxCol + 1).setValue(atualizacoesObj[col]);
        }
      });
      return true;
    }
  }
  return false;
}

function validarConvite(codigoConvite) {
  const codigo = String(codigoConvite || '').trim();
  if (!codigo) {
    return { ok: false, motivo: 'INVALIDO', error: 'Código de convite não informado.' };
  }

  const bolao = buscarBolaoPorConvite_(codigo);
  if (!bolao) {
    return { ok: false, motivo: 'INVALIDO', error: 'Link de convite inválido ou expirado.' };
  }

  const statusBolao = String(bolao.status || 'ATIVO').trim().toUpperCase();
  const conviteAtivo = isVerdadeiro_(bolao.convite_ativo) && statusBolao === 'ATIVO';

  return {
    ok: true,
    bolao: {
      nome: String(bolao.nome || 'Bolão'),
      tipo: String(bolao.tipo || 'FREQUENTE').toUpperCase(),
      cor_tema: String(bolao.cor_tema || '#10b981'),
      convite_ativo: conviteAtivo
    }
  };
}

function verificarTelefoneConvite(codigoConvite, telefone) {
  const validacao = validarConvite(codigoConvite);
  if (!validacao.ok) return validacao;

  const telNorm = normalizarTelefoneFase3_(telefone);
  if (telNorm.length < 10 || telNorm.length > 11) {
    return { ok: false, error: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' };
  }

  const usuarios = getSheetObjects_('Usuarios');
  const user = usuarios.find(u => normalizarTelefoneFase3_(u.telefone) === telNorm);

  if (!user) {
    if (!validacao.bolao.convite_ativo) {
      return {
        ok: false,
        motivo: 'ENCERRADO',
        error: 'As inscrições para este bolão estão pausadas ou encerradas.'
      };
    }
    return {
      ok: true,
      existe: false,
      primeiro_nome: '',
      convite_ativo: validacao.bolao.convite_ativo
    };
  }

  if (!usuarioAtivo_(user.ativo)) {
    return { ok: false, error: 'Esta conta está inativa. Procure o administrador.' };
  }

  return {
    ok: true,
    existe: true,
    primeiro_nome: extrairPrimeiroNome_(user.nome),
    convite_ativo: validacao.bolao.convite_ativo
  };
}

function solicitarEntradaConvite(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const validacao = validarConvite(data.codigo_convite);
    if (!validacao.ok) return validacao;

    const bolao = buscarBolaoPorConvite_(data.codigo_convite);
    const bolaoId = String(bolao.bolao_id);
    const conviteAberto = validacao.bolao.convite_ativo;

    const telNorm = normalizarTelefoneFase3_(data.telefone);
    if (telNorm.length < 10 || telNorm.length > 11) {
      return { ok: false, error: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' };
    }

    const usuarios = getSheetObjects_('Usuarios');
    let user = usuarios.find(u => normalizarTelefoneFase3_(u.telefone) === telNorm);
    const agora = formatarDataHoraBR_();

    if (user) {
      if (!usuarioAtivo_(user.ativo)) {
        return { ok: false, error: 'Sua conta está inativa. Fale com o administrador.' };
      }

      const usuarioSessaoConvite = data.sessao_ativa ? obterUsuarioDaSessao_(data.session_token) : null;
      const usarSessaoAtiva = Boolean(usuarioSessaoConvite) &&
        String(data.id_usuario || '') === String(usuarioSessaoConvite.id_usuario) &&
        String(usuarioSessaoConvite.id_usuario) === String(user.id_usuario);
      if (data.sessao_ativa && !usarSessaoAtiva) {
        return { ok: false, error: 'Sua sessão não pôde ser confirmada. Entre novamente no portal.' };
      }

      if (!usarSessaoAtiva) {
        const senhaInformada = String(data.senha || '').trim();
        if (!senhaInformada || String(user.senha || '').trim() !== senhaInformada) {
          return { ok: false, error: 'Senha incorreta para este telefone.' };
        }
      }

      const isSuper = ehSuperAdmin(user);
      const membros = getSheetObjects_('Membros_Bolao');
      const vinculo = membros.find(
        m => String(m.id_usuario) === String(user.id_usuario) && String(m.bolao_id) === bolaoId
      );

      if (isSuper || (vinculo && String(vinculo.status_membro).toUpperCase() === 'APROVADO')) {
        const meusBoloes = listarMeusBoloes(user.id_usuario);
        return {
          ok: true,
          status_membro: 'APROVADO',
          ja_aprovado: true,
          bolao_id: bolaoId,
          user: montarPayloadUsuarioPublico_(user),
          boloes: meusBoloes.ok ? meusBoloes.boloes : [],
          session_token: usarSessaoAtiva ? String(data.session_token) : criarSessaoUsuario_(user.id_usuario)
        };
      }

      if (vinculo && String(vinculo.status_membro).toUpperCase() === 'PENDENTE') {
        const meusBoloes = listarMeusBoloes(user.id_usuario);
        return {
          ok: true,
          status_membro: 'PENDENTE',
          ja_pendente: true,
          bolao_id: bolaoId,
          bolao: validacao.bolao,
          user: montarPayloadUsuarioPublico_(user),
          boloes: meusBoloes.ok ? meusBoloes.boloes : [],
          session_token: usarSessaoAtiva ? String(data.session_token) : criarSessaoUsuario_(user.id_usuario)
        };
      }

      if (!conviteAberto) {
        return { ok: false, motivo: 'ENCERRADO', error: 'As inscrições para este bolão estão pausadas ou encerradas.' };
      }

      if (vinculo) {
        atualizarLinhaPorColunaChave_('Membros_Bolao', 'id_vinculo', vinculo.id_vinculo, {
          status_membro: 'PENDENTE',
          data_solicitacao: agora,
          data_aprovacao: '',
          aprovado_por: '',
          cota_padrao: 1
        });
      } else {
        appendObjetoNaAba_('Membros_Bolao', {
          id_vinculo: 'VINC_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
          bolao_id: bolaoId,
          id_usuario: user.id_usuario,
          telefone: telNorm,
          papel: 'participante',
          status_membro: 'PENDENTE',
          data_solicitacao: agora,
          data_aprovacao: '',
          aprovado_por: '',
          cota_padrao: 1
        });
      }

      const nomeBolaoConv = String(bolao.nome || validacao.bolao.nome || 'Bolão').trim();
      notificarAdminsDoBolao_(
        bolaoId,
        `👥 Nova solicitação — ${nomeBolaoConv}`,
        `${String(user.nome || 'Participante').trim()} (${telNorm}) pediu para entrar no ${nomeBolaoConv} pelo link de convite. Abra o painel Admin para aprovar.`
      );

      const meusBoloes = listarMeusBoloes(user.id_usuario);
      return {
        ok: true,
        status_membro: 'PENDENTE',
        bolao_id: bolaoId,
        bolao: validacao.bolao,
        user: montarPayloadUsuarioPublico_(user),
        boloes: meusBoloes.ok ? meusBoloes.boloes : [],
        session_token: usarSessaoAtiva ? String(data.session_token) : criarSessaoUsuario_(user.id_usuario)
      };
    }

    if (!conviteAberto) {
      return { ok: false, motivo: 'ENCERRADO', error: 'As inscrições para este bolão estão pausadas ou encerradas.' };
    }

    const nome = String(data.nome || '').trim();
    const senha = String(data.senha || '').trim();
    const nomeComprovante = String(data.nome_comprovante || '').trim() || normalizarNomeComprovante_(nome);

    if (nome.length < 3) {
      return { ok: false, error: 'Informe seu nome completo (mínimo 3 caracteres).' };
    }
    if (senha.length < 4) {
      return { ok: false, error: 'Crie uma senha com pelo menos 4 caracteres.' };
    }

    const novoIdUsuario = 'USR_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const novoUsuario = {
      id_usuario: novoIdUsuario,
      nome: nome,
      nome_comprovante: nomeComprovante,
      telefone: telNorm,
      senha: senha,
      perfil: 'participante',
      ativo: 'SIM',
      push_subscription: 'ONESIGNAL:mega_' + novoIdUsuario,
      super_admin: 'NAO'
    };

    appendObjetoNaAba_('Usuarios', novoUsuario);

    appendObjetoNaAba_('Membros_Bolao', {
      id_vinculo: 'VINC_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      bolao_id: bolaoId,
      id_usuario: novoIdUsuario,
      telefone: telNorm,
      papel: 'participante',
      status_membro: 'PENDENTE',
      data_solicitacao: agora,
      data_aprovacao: '',
      aprovado_por: '',
      cota_padrao: 1
    });

    const nomeBolaoNovo = String(bolao.nome || validacao.bolao.nome || 'Bolão').trim();
    notificarAdminsDoBolao_(
      bolaoId,
      `👥 Novo membro — ${nomeBolaoNovo}`,
      `${nome} (${telNorm}) criou conta e pediu para entrar no ${nomeBolaoNovo} pelo link de convite. Abra o painel Admin para aprovar.`
    );

    const meusBoloes = listarMeusBoloes(novoIdUsuario);
    return {
      ok: true,
      novo_usuario: true,
      status_membro: 'PENDENTE',
      bolao_id: bolaoId,
      bolao: validacao.bolao,
      user: montarPayloadUsuarioPublico_(novoUsuario),
      boloes: meusBoloes.ok ? meusBoloes.boloes : [],
      session_token: criarSessaoUsuario_(novoIdUsuario)
    };
  } finally {
    lock.releaseLock();
  }
}

function montarPayloadUsuarioPublico_(u) {
  return {
    id_usuario: String(u.id_usuario),
    nome: String(u.nome || ''),
    nome_comprovante: String(u.nome_comprovante || ''),
    telefone: normalizarTelefoneFase3_(u.telefone),
    perfil: String(u.perfil || 'participante'),
    super_admin: isVerdadeiro_(u.super_admin)
  };
}

// =========================================================================
// FASE 4/5 — APROVAÇÕES, CONVITES, MEMBROS E GESTÃO UNIFICADA DE BOLÕES
// =========================================================================
function validarAdminBolao_(adminId, bolaoId) {
  const uid = String(adminId || '').trim();
  const bid = resolverBolaoId(bolaoId);
  const user = getSheetObjects_(SHEET_NAMES.USUARIOS).find(u =>
    String(u.id_usuario || '').trim() === uid && usuarioAtivo_(u.ativo)
  );
  if (!user) return { ok: false, error: 'Usuário administrador inválido ou inativo.' };
  if (!ehAdminDoBolao(uid, bid)) return { ok: false, error: 'Você não tem permissão administrativa neste bolão.' };
  const bolao = getSheetObjects_(SHEET_NAMES.BOLOES).find(b => String(b.bolao_id || '').trim() === bid);
  if (!bolao) return { ok: false, error: 'Bolão não encontrado.' };
  return { ok: true, user: user, superAdmin: ehSuperAdmin(user), bolao: bolao, bolaoId: bid };
}

function listarPendentes(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const usuarios = getSheetObjects_(SHEET_NAMES.USUARIOS);
  const mapaUsuarios = {};
  usuarios.forEach(u => mapaUsuarios[String(u.id_usuario)] = u);
  const pendentes = getSheetObjects_(SHEET_NAMES.MEMBROS_BOLAO)
    .filter(m => String(m.bolao_id || '').trim() === auth.bolaoId &&
      String(m.status_membro || '').trim().toUpperCase() === 'PENDENTE')
    .map(m => {
      const u = mapaUsuarios[String(m.id_usuario)] || {};
      return {
        id_vinculo: String(m.id_vinculo || ''),
        id_usuario: String(m.id_usuario || ''),
        nome: String(u.nome || 'Participante'),
        telefone: normalizarTelefoneFase3_(m.telefone || u.telefone),
        papel: String(m.papel || 'participante'),
        status_membro: 'PENDENTE',
        data_solicitacao: String(m.data_solicitacao || '')
      };
    });
  pendentes.sort((a, b) => String(a.data_solicitacao).localeCompare(String(b.data_solicitacao)));
  return { success: true, pendentes: pendentes, total: pendentes.length };
}

function decidirSolicitacao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const idVinculo = String(data.id_vinculo || '').trim();
  const decisao = String(data.decisao || '').trim().toUpperCase();
  if (!idVinculo || ['APROVADO', 'RECUSADO'].indexOf(decisao) < 0) {
    return { success: false, message: 'Solicitação ou decisão inválida.' };
  }
  const membrosData = getSheetData(SHEET_NAMES.MEMBROS_BOLAO);
  const membro = membrosData.rows.find(m =>
    String(m.id_vinculo || '') === idVinculo &&
    String(m.bolao_id || '').trim() === auth.bolaoId
  );
  if (!membro) return { success: false, message: 'Solicitação não encontrada neste bolão.' };
  if (String(membro.status_membro || '').trim().toUpperCase() !== 'PENDENTE') {
    return { success: false, message: 'Esta solicitação já foi processada.' };
  }

  const agora = formatarDataHoraBR_();
  const atualizado = atualizarLinhaPorColunaChave_('Membros_Bolao', 'id_vinculo', idVinculo, {
    status_membro: decisao,
    data_aprovacao: agora,
    aprovado_por: String(auth.user.id_usuario)
  });
  if (!atualizado) return { success: false, message: 'Não foi possível atualizar a solicitação.' };

  let pushEnviado = false;
  let avisoPush = '';
  if (isVerdadeiro_(data.notificar)) {
    try {
      const titulo = decisao === 'APROVADO' ? '🍀 Acesso liberado' : 'Solicitação de entrada atualizada';
      const corpo = decisao === 'APROVADO'
        ? 'Sua entrada no ' + String(auth.bolao.nome || 'bolão') + ' foi aprovada. Abra o portal para acessar os jogos.'
        : 'Sua solicitação para participar do ' + String(auth.bolao.nome || 'bolão') + ' não foi aprovada.';
      enviarPushOneSignal(['mega_' + String(membro.id_usuario)], titulo, corpo);
      pushEnviado = true;
    } catch (err) {
      avisoPush = ' A decisão foi salva, mas a notificação não pôde ser enviada: ' + err.message;
    }
  }
  return {
    success: true,
    message: 'Solicitação ' + (decisao === 'APROVADO' ? 'aprovada' : 'recusada') + ' com sucesso.' + avisoPush,
    status_membro: decisao,
    push_enviado: pushEnviado
  };
}

function obterConfigAdminBolao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const b = auth.bolao;
  return {
    success: true,
    bolao: {
      bolao_id: String(b.bolao_id || ''),
      nome: String(b.nome || ''),
      tipo: String(b.tipo || 'FREQUENTE'),
      status: String(b.status || 'ATIVO'),
      cor_tema: String(b.cor_tema || '#10b981'),
      codigo_convite: String(b.codigo_convite || ''),
      convite_ativo: isVerdadeiro_(b.convite_ativo),
      recebedor_nome: String(b.recebedor_nome || ''),
      chave_pix: String(b.chave_pix || ''),
      pasta_drive: String(b.pasta_drive || '')
    }
  };
}

function atualizarConviteBolao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const atualizacoes = {};
  if (data.hasOwnProperty('convite_ativo')) {
    atualizacoes.convite_ativo = isVerdadeiro_(data.convite_ativo) ? 'SIM' : 'NAO';
  }
  if (isVerdadeiro_(data.regenerar_codigo)) {
    const todos = getSheetObjects_(SHEET_NAMES.BOLOES);
    let novoCodigo = '';
    for (let tentativas = 0; tentativas < 20; tentativas++) {
      novoCodigo = gerarCodigoConvite(auth.bolao.nome || 'BOLAO');
      if (!todos.some(b => String(b.codigo_convite || '').trim().toUpperCase() === novoCodigo.toUpperCase())) break;
      novoCodigo = '';
    }
    if (!novoCodigo) return { success: false, message: 'Não foi possível gerar um código exclusivo. Tente novamente.' };
    atualizacoes.codigo_convite = novoCodigo;
  }
  if (!Object.keys(atualizacoes).length) return { success: false, message: 'Nenhuma alteração informada.' };
  if (!atualizarLinhaPorColunaChave_('Boloes', 'bolao_id', auth.bolaoId, atualizacoes)) {
    return { success: false, message: 'Não foi possível atualizar o convite.' };
  }
  const atualizado = obterBolaoPorId(auth.bolaoId);
  return {
    success: true,
    message: 'Configuração do convite atualizada.',
    bolao: {
      bolao_id: atualizado.bolao_id,
      nome: atualizado.nome,
      codigo_convite: atualizado.codigo_convite,
      convite_ativo: atualizado.convite_ativo
    }
  };
}

function listarMembrosBolao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const usuarios = getSheetObjects_(SHEET_NAMES.USUARIOS);
  const mapa = {};
  usuarios.forEach(u => mapa[String(u.id_usuario)] = u);
  const membros = getSheetObjects_(SHEET_NAMES.MEMBROS_BOLAO)
    .filter(m => String(m.bolao_id || '').trim() === auth.bolaoId &&
      String(m.status_membro || '').trim().toUpperCase() !== 'REMOVIDO')
    .map(m => {
      const u = mapa[String(m.id_usuario)] || {};
      return {
        id_vinculo: String(m.id_vinculo || ''),
        id_usuario: String(m.id_usuario || ''),
        nome: String(u.nome || 'Participante'),
        telefone: normalizarTelefoneFase3_(m.telefone || u.telefone),
        papel: String(m.papel || 'participante').toLowerCase(),
        cota_padrao: parseCotaPadrao_(m.cota_padrao, 1),
        status_membro: String(m.status_membro || '').toUpperCase(),
        data_solicitacao: String(m.data_solicitacao || ''),
        data_aprovacao: String(m.data_aprovacao || '')
      };
    });
  membros.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  return { success: true, membros: membros };
}

function listarUsuariosDisponiveisBolao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };

  const usuariosAtivos = getSheetObjects_(SHEET_NAMES.USUARIOS)
    .filter(u => usuarioAtivo_(u.ativo) && String(u.id_usuario || '').trim() !== '');

  const vinculosBolao = {};
  getSheetObjects_(SHEET_NAMES.MEMBROS_BOLAO)
    .filter(m => String(m.bolao_id || '').trim() === auth.bolaoId)
    .forEach(m => {
      const uid = String(m.id_usuario || '').trim();
      if (uid) vinculosBolao[uid] = m;
    });

  const disponiveis = [];
  usuariosAtivos.forEach(u => {
    const uid = String(u.id_usuario || '').trim();
    const vinc = vinculosBolao[uid] || null;
    const statusAtual = vinc ? String(vinc.status_membro || '').trim().toUpperCase() : '';
    if (statusAtual === 'APROVADO') return;

    disponiveis.push({
      id_usuario: uid,
      nome: String(u.nome || 'Participante').trim(),
      telefone: normalizarTelefoneFase3_(u.telefone),
      status_anterior: statusAtual
    });
  });

  disponiveis.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  return { success: true, usuarios: disponiveis };
}

function adicionarMembroBolao(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
    if (!auth.ok) return { success: false, message: auth.error };

    const papelRaw = String(data.papel || 'participante').trim().toLowerCase();
    const papel = ['participante', 'admin_bolao'].indexOf(papelRaw) >= 0 ? papelRaw : 'participante';
    const cotaPadrao = parseCotaPadrao_(data.cota_padrao, 1);
    const labelPapel = papel === 'admin_bolao' ? 'Administrador' : 'Participante';
    const agora = formatarDataHoraBR_();
    const aprovadorId = String(auth.user.id_usuario);

    const userData = getSheetData(SHEET_NAMES.USUARIOS);
    const membrosData = getSheetData(SHEET_NAMES.MEMBROS_BOLAO);

    const idAlvoParam = String(data.id_usuario_alvo || '').trim();
    let userAlvo = null;
    let contaCriadaAgora = false;

    if (idAlvoParam) {
      userAlvo = userData.rows.find(u => String(u.id_usuario || '').trim() === idAlvoParam) || null;
      if (!userAlvo) {
        return { success: false, message: 'Usuário selecionado não encontrado.' };
      }
      if (!usuarioAtivo_(userAlvo.ativo)) {
        return { success: false, message: 'Este usuário está inativo no sistema.' };
      }
    } else {
      const nome = String(data.nome || '').trim();
      const telNorm = normalizarTelefoneFase3_(data.telefone);
      const senha = String(data.senha || '').trim();
      const nomeComprovante = String(data.nome_comprovante || '').trim() || normalizarNomeComprovante_(nome);

      if (nome.length < 2) {
        return { success: false, message: 'Informe o nome completo do novo membro.' };
      }
      if (telNorm.length < 10 || telNorm.length > 11) {
        return { success: false, message: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' };
      }
      if (senha.length < 4) {
        return { success: false, message: 'Informe uma senha inicial com pelo menos 4 caracteres.' };
      }

      const existentePorTel = userData.rows.find(u => normalizarTelefoneFase3_(u.telefone) === telNorm) || null;
      if (existentePorTel) {
        userAlvo = existentePorTel;
        if (!usuarioAtivo_(userAlvo.ativo) && userAlvo._rowIndex) {
          userData.sheet.getRange(userAlvo._rowIndex, 7).setValue('SIM');
        }
      } else {
        const novoIdUsuario = 'USR_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        const novoRegistro = {
          id_usuario: novoIdUsuario,
          nome: nome,
          nome_comprovante: nomeComprovante,
          telefone: telNorm,
          senha: senha,
          perfil: 'participante',
          ativo: 'SIM',
          push_subscription: 'ONESIGNAL:mega_' + novoIdUsuario,
          super_admin: 'NAO'
        };
        appendObjetoNaAba_(SHEET_NAMES.USUARIOS, novoRegistro);
        userAlvo = novoRegistro;
        contaCriadaAgora = true;
      }
    }

    const uidFinal = String(userAlvo.id_usuario).trim();
    const telFinal = normalizarTelefoneFase3_(userAlvo.telefone);

    // Garante identificador Push preenchido na conta
    if (!contaCriadaAgora && userAlvo._rowIndex && String(userAlvo.push_subscription || '').trim() === '') {
      userData.sheet.getRange(userAlvo._rowIndex, 8).setValue('ONESIGNAL:mega_' + uidFinal);
    }

    const vinculoExistente = membrosData.rows.find(m =>
      String(m.bolao_id || '').trim() === auth.bolaoId &&
      String(m.id_usuario || '').trim() === uidFinal
    );

    if (vinculoExistente) {
      const statusAnt = String(vinculoExistente.status_membro || '').trim().toUpperCase();
      if (statusAnt === 'APROVADO') {
        return {
          success: false,
          message: `${userAlvo.nome} já é membro aprovado deste bolão.`
        };
      }

      atualizarLinhaPorColunaChave_(SHEET_NAMES.MEMBROS_BOLAO, 'id_vinculo', vinculoExistente.id_vinculo, {
        telefone: telFinal,
        papel: papel,
        status_membro: 'APROVADO',
        data_aprovacao: agora,
        aprovado_por: aprovadorId,
        cota_padrao: cotaPadrao
      });

      return {
        success: true,
        message: `${userAlvo.nome} foi aprovado(a) e vinculado(a) ao bolão como ${labelPapel}!`,
        id_usuario: uidFinal
      };
    }

    appendObjetoNaAba_(SHEET_NAMES.MEMBROS_BOLAO, {
      id_vinculo: 'VINC_' + Utilities.getUuid(),
      bolao_id: auth.bolaoId,
      id_usuario: uidFinal,
      telefone: telFinal,
      papel: papel,
      status_membro: 'APROVADO',
      data_solicitacao: agora,
      data_aprovacao: agora,
      aprovado_por: aprovadorId,
      cota_padrao: cotaPadrao
    });

    const msg = contaCriadaAgora
      ? `${userAlvo.nome} foi cadastrado(a) e adicionado(a) ao bolão como ${labelPapel}!`
      : `${userAlvo.nome} foi adicionado(a) ao bolão como ${labelPapel}!`;

    return {
      success: true,
      message: msg,
      id_usuario: uidFinal,
      novo_usuario: contaCriadaAgora
    };
  } finally {
    lock.releaseLock();
  }
}

function gerenciarMembroBolao(data) {
  const auth = validarAdminBolao_(data.adminId || data.id_usuario, data.bolao_id);
  if (!auth.ok) return { success: false, message: auth.error };
  const uidAlvo = String(data.id_usuario_alvo || '').trim();
  const acao = String(data.acao || '').trim().toLowerCase();
  if (!uidAlvo || ['papel', 'remover', 'cota'].indexOf(acao) < 0) {
    return { success: false, message: 'Ação de gerenciamento inválida.' };
  }

  const membroData = getSheetData(SHEET_NAMES.MEMBROS_BOLAO);
  const membro = membroData.rows.find(m =>
    String(m.bolao_id || '').trim() === auth.bolaoId &&
    String(m.id_usuario || '').trim() === uidAlvo
  );
  if (!membro) return { success: false, message: 'Vínculo não encontrado neste bolão.' };

  if (acao === 'cota') {
    if (String(membro.status_membro || '').toUpperCase() !== 'APROVADO') {
      return { success: false, message: 'Somente membros aprovados podem ter a cota padrão alterada.' };
    }
    const novaCota = parseCotaPadrao_(data.cota_padrao, -1);
    if (novaCota < 0 || novaCota > 20) {
      return { success: false, message: 'Informe uma cota padrão válida (entre 0 e 20).' };
    }
    const okCota = atualizarLinhaPorColunaChave_('Membros_Bolao', 'id_vinculo', membro.id_vinculo, {
      cota_padrao: novaCota
    });
    return okCota
      ? { success: true, message: 'Cota padrão atualizada para ' + String(novaCota).replace('.', ',') + '.' }
      : { success: false, message: 'Não foi possível atualizar a cota padrão.' };
  }

  if (uidAlvo === String(auth.user.id_usuario) && !auth.superAdmin) {
    return { success: false, message: 'Um administrador não pode remover ou rebaixar a própria conta por esta tela.' };
  }

  const usuarioAlvo = getSheetObjects_(SHEET_NAMES.USUARIOS).find(u => String(u.id_usuario) === uidAlvo);
  if (usuarioAlvo && ehSuperAdmin(usuarioAlvo)) {
    return { success: false, message: 'Contas super_admin não podem ser alteradas por esta gestão de membros.' };
  }

  const papelAtual = String(membro.papel || 'participante').toLowerCase();
  let campos = {};
  if (acao === 'papel') {
    const novoPapel = String(data.papel || '').trim().toLowerCase();
    if (['participante', 'admin_bolao'].indexOf(novoPapel) < 0) {
      return { success: false, message: 'Papel inválido.' };
    }
    if (String(membro.status_membro || '').toUpperCase() !== 'APROVADO') {
      return { success: false, message: 'Somente membros aprovados podem ter o papel alterado.' };
    }
    if (papelAtual === 'admin_bolao' && novoPapel !== 'admin_bolao') {
      const outrosAdmins = membroData.rows.filter(m =>
        String(m.bolao_id || '').trim() === auth.bolaoId &&
        String(m.id_usuario || '').trim() !== uidAlvo &&
        String(m.status_membro || '').toUpperCase() === 'APROVADO' &&
        String(m.papel || '').toLowerCase() === 'admin_bolao'
      );
      if (!outrosAdmins.length && !auth.superAdmin) {
        return { success: false, message: 'Não é possível remover o último administrador deste bolão.' };
      }
    }
    campos = { papel: novoPapel };
  } else {
    if (papelAtual === 'admin_bolao') {
      const outrosAdmins = membroData.rows.filter(m =>
        String(m.bolao_id || '').trim() === auth.bolaoId &&
        String(m.id_usuario || '').trim() !== uidAlvo &&
        String(m.status_membro || '').toUpperCase() === 'APROVADO' &&
        String(m.papel || '').toLowerCase() === 'admin_bolao'
      );
      if (!outrosAdmins.length && !auth.superAdmin) {
        return { success: false, message: 'Não é possível remover o último administrador deste bolão.' };
      }
    }
    campos = { status_membro: 'REMOVIDO', data_aprovacao: formatarDataHoraBR_(), aprovado_por: String(auth.user.id_usuario) };
  }
  const ok = atualizarLinhaPorColunaChave_('Membros_Bolao', 'id_vinculo', membro.id_vinculo, campos);
  return ok
    ? { success: true, message: acao === 'remover' ? 'Membro removido deste bolão.' : 'Papel do membro atualizado.' }
    : { success: false, message: 'Não foi possível atualizar o vínculo.' };
}

// Permite que tanto Super Admin (todos os bolões) quanto Admin de Bolão (seus bolões) listem no painel unificado
function listarBoloesAdmin(data) {
  const uid = String(data.adminId || data.id_usuario || '').trim();
  const user = getSheetObjects_(SHEET_NAMES.USUARIOS).find(
    u => String(u.id_usuario || '').trim() === uid && usuarioAtivo_(u.ativo)
  );
  if (!user) return { success: false, message: 'Usuário inválido ou inativo.' };

  const isSuper = ehSuperAdmin(user);
  let idsPermitidos = null;

  if (!isSuper) {
    const meusVinculosAdmin = getSheetObjects_(SHEET_NAMES.MEMBROS_BOLAO).filter(m =>
      String(m.id_usuario || '').trim() === uid &&
      String(m.status_membro || '').trim().toUpperCase() === 'APROVADO' &&
      String(m.papel || '').trim().toLowerCase() === 'admin_bolao'
    );
    idsPermitidos = new Set(meusVinculosAdmin.map(m => String(m.bolao_id || '').trim()));
    if (idsPermitidos.size === 0) {
      return { success: false, message: 'Você não tem permissão administrativa em nenhum bolão.' };
    }
  }

  const boloes = getSheetObjects_(SHEET_NAMES.BOLOES)
    .filter(b => isSuper || idsPermitidos.has(String(b.bolao_id || '').trim()))
    .map(b => ({
      bolao_id: String(b.bolao_id || ''),
      nome: String(b.nome || ''),
      tipo: String(b.tipo || 'FREQUENTE'),
      status: String(b.status || 'ATIVO'),
      cor_tema: String(b.cor_tema || '#10b981'),
      recebedor_nome: String(b.recebedor_nome || ''),
      chave_pix: String(b.chave_pix || ''),
      codigo_convite: String(b.codigo_convite || ''),
      convite_ativo: isVerdadeiro_(b.convite_ativo),
      pasta_drive: String(b.pasta_drive || ''),
      data_criacao: String(b.data_criacao || '')
    }));

  boloes.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  return { success: true, boloes: boloes };
}

function criarBolao(data) {
  const uid = String(data.adminId || data.id_usuario || '').trim();
  const ator = getSheetObjects_(SHEET_NAMES.USUARIOS).find(u => String(u.id_usuario || '').trim() === uid && usuarioAtivo_(u.ativo));
  if (!ator || !ehSuperAdmin(ator)) return { success: false, message: 'Apenas super_admin pode criar bolões.' };

  const nome = String(data.nome || '').trim();
  const tipo = String(data.tipo || '').trim().toUpperCase();
  const cor = String(data.cor_tema || '#10b981').trim();
  const recebedor = String(data.recebedor_nome || '').trim();
  const chavePix = String(data.chave_pix || '').trim();
  if (nome.length < 3) return { success: false, message: 'Informe um nome para o bolão (mínimo 3 caracteres).' };
  if (['FREQUENTE', 'COMEMORATIVO'].indexOf(tipo) < 0) return { success: false, message: 'Tipo de bolão inválido.' };
  if (!/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(cor)) return { success: false, message: 'Informe uma cor hexadecimal válida.' };
  if (!recebedor || !chavePix) return { success: false, message: 'Informe o recebedor e a chave Pix.' };

  const telefoneAdmin = normalizarTelefoneFase3_(data.admin_telefone || '');
  let adminInicial = ator;
  if (telefoneAdmin) {
    adminInicial = getSheetObjects_(SHEET_NAMES.USUARIOS).find(u =>
      normalizarTelefoneFase3_(u.telefone) === telefoneAdmin && usuarioAtivo_(u.ativo)
    );
    if (!adminInicial) return { success: false, message: 'Não existe usuário ativo com o telefone informado para administrador inicial.' };
  }

  const idBase = normalizarTextoNome(nome).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').substring(0, 36) || 'bolao';
  const bolaoId = 'bolao_' + idBase + '_' + new Date().getTime();
  const codigoConvite = gerarCodigoConvite(nome);
  const nomePasta = String(data.pasta_drive || ('Comprovantes_' + bolaoId)).trim();
  let pasta;
  try {
    pasta = obterOuCriarPastaComprovantes(nomePasta);
  } catch (err) {
    return { success: false, message: 'Não foi possível criar/acessar a pasta do Drive: ' + err.message };
  }
  const agora = formatarDataHoraBR_();
  appendObjetoNaAba_('Boloes', {
    bolao_id: bolaoId,
    nome: nome,
    tipo: tipo,
    status: 'ATIVO',
    cor_tema: cor,
    recebedor_nome: recebedor,
    chave_pix: chavePix,
    codigo_convite: codigoConvite,
    convite_ativo: 'SIM',
    pasta_drive: pasta.getName(),
    data_criacao: agora
  });
  appendObjetoNaAba_('Membros_Bolao', {
    id_vinculo: 'VINC_' + Utilities.getUuid(),
    bolao_id: bolaoId,
    id_usuario: String(adminInicial.id_usuario),
    telefone: normalizarTelefoneFase3_(adminInicial.telefone),
    papel: 'admin_bolao',
    status_membro: 'APROVADO',
    data_solicitacao: agora,
    data_aprovacao: agora,
    aprovado_por: uid,
    cota_padrao: 1
  });
  return {
    success: true,
    message: 'Bolão criado com sucesso.',
    bolao: {
      bolao_id: bolaoId,
      nome: nome,
      tipo: tipo,
      status: 'ATIVO',
      cor_tema: cor,
      codigo_convite: codigoConvite,
      convite_ativo: true,
      recebedor_nome: recebedor,
      chave_pix: chavePix,
      pasta_drive: pasta.getName()
    }
  };
}

function atualizarBolao(data) {
  const uid = String(data.adminId || data.id_usuario || '').trim();
  const user = getSheetObjects_(SHEET_NAMES.USUARIOS).find(
    u => String(u.id_usuario || '').trim() === uid && usuarioAtivo_(u.ativo)
  );
  if (!user) return { success: false, message: 'Usuário inválido ou inativo.' };

  const bid = resolverBolaoId(data.bolao_id);
  const superAdmin = ehSuperAdmin(user);
  if (!superAdmin && !ehAdminDoBolao(uid, bid)) {
    return { success: false, message: 'Apenas o administrador deste bolão pode editá-lo.' };
  }

  const bolao = getSheetObjects_(SHEET_NAMES.BOLOES).find(b => String(b.bolao_id || '').trim() === bid);
  if (!bolao) return { success: false, message: 'Bolão não encontrado.' };

  const campos = {};
  if (data.hasOwnProperty('nome')) {
    const nome = String(data.nome || '').trim();
    if (nome.length < 3) return { success: false, message: 'Nome do bolão inválido.' };
    campos.nome = nome;
  }
  if (data.hasOwnProperty('tipo')) {
    const tipo = String(data.tipo || '').trim().toUpperCase();
    if (['FREQUENTE', 'COMEMORATIVO'].indexOf(tipo) < 0) return { success: false, message: 'Tipo de bolão inválido.' };
    campos.tipo = tipo;
  }
  if (data.hasOwnProperty('cor_tema')) {
    const cor = String(data.cor_tema || '').trim();
    if (!/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(cor)) return { success: false, message: 'Cor hexadecimal inválida.' };
    campos.cor_tema = cor;
  }
  if (data.hasOwnProperty('recebedor_nome')) {
    const nomeRecebedor = String(data.recebedor_nome || '').trim();
    if (!nomeRecebedor) return { success: false, message: 'O nome do recebedor não pode ficar vazio.' };
    campos.recebedor_nome = nomeRecebedor;
  }
  if (data.hasOwnProperty('chave_pix')) {
    const pix = String(data.chave_pix || '').trim();
    if (!pix) return { success: false, message: 'A chave Pix não pode ficar vazia.' };
    campos.chave_pix = pix;
  }
  if (data.hasOwnProperty('pasta_drive')) campos.pasta_drive = String(data.pasta_drive || '').trim();
  if (data.hasOwnProperty('status')) {
    if (!superAdmin) return { success: false, message: 'Apenas super_admin pode alterar o status/arquivar bolões.' };
    const status = String(data.status || '').trim().toUpperCase();
    if (['ATIVO', 'ENCERRADO', 'ARQUIVADO'].indexOf(status) < 0) return { success: false, message: 'Status inválido.' };
    campos.status = status;
    if (status !== 'ATIVO') campos.convite_ativo = 'NAO';
  }
  if (!Object.keys(campos).length) return { success: false, message: 'Nenhuma alteração informada.' };
  const ok = atualizarLinhaPorColunaChave_('Boloes', 'bolao_id', bid, campos);
  return ok
    ? { success: true, message: 'Configurações do bolão atualizadas.' }
    : { success: false, message: 'Não foi possível salvar as alterações.' };
}

function arquivarBolao(data) {
  data = data || {};
  data.status = 'ARQUIVADO';
  return atualizarBolao(data);
}

// =========================================================================
// ADMIN & CADASTRO DE JOGOS v4 — MULTI-SELEÇÃO DE DEZENAS (01 A 60),
// VALOR BR (VÍRGULA/PONTO), AUTO-CARGA DE PARTICIPANTES E GESTÃO DE BOLÕES
// =========================================================================

// Converte entrada monetária com vírgula ou ponto ("72,00", "R$ 1.250,50", "72.00") em Number
function fmtDataAdmin_(val, fallback = '') {
  if (typeof formatarDataBR_ === 'function') return formatarDataBR_(val, fallback);
  return String(val || '').trim() || fallback;
}

function parseNumeroBR(valor) {
  if (typeof valor === 'number') return isNaN(valor) ? 0 : valor;
  const limpo = String(valor || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!limpo) return 0;
  if (limpo.includes(',')) {
    const num = parseFloat(limpo.replace(/\./g, '').replace(',', '.'));
    return isNaN(num) ? 0 : num;
  }
  const num = parseFloat(limpo);
  return isNaN(num) ? 0 : num;
}

function obterCotaPadraoUsuario_(u) {
  if (!u) return 1;
  const raw = u.cota_padrao;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
    const num = parseNumeroBR(raw);
    if (!isNaN(num) && num >= 0) return num;
  }
  return 1;
}

function obterParticipantesPadraoBolao_() {
  return (Array.isArray(state.usuarios) ? state.usuarios : [])
    .map(u => ({
      id_usuario: String(u.id_usuario || '').trim(),
      nome_usuario: String(u.nome || u.id_usuario || '').trim(),
      fracao_cota: obterCotaPadraoUsuario_(u)
    }))
    .filter(p => p.id_usuario && p.fracao_cota > 0);
}


// =========================================================================
// ABERTURA / FECHAMENTO DO PAINEL "CADASTRAR JOGOS" (EM JOGOS & CONCURSOS)
// =========================================================================
async function abrirCadastroJogos() {
  if (!usuarioEhAdminNoBolao()) return;

  const card = document.getElementById('cardAdminRodada');
  if (!card) return;

  if (!Array.isArray(state.jogosBuilderNovo) || state.jogosBuilderNovo.length === 0) {
    state.jogosBuilderNovo = [[]];
  }
  state.valorRodadaEditadoManualmente = false;

  card.classList.remove('hidden');
  renderAdminFormRodada();
  const concAlvoComem = typeof obterConcursoAlvoBolao_ === 'function' ? obterConcursoAlvoBolao_() : '';
  if (concAlvoComem) {
    const inpIni = document.getElementById('rodadaConcurso');
    const inpFim = document.getElementById('rodadaConcursoFim');
    if (inpIni && !String(inpIni.value || '').trim()) inpIni.value = concAlvoComem;
    if (inpFim && !String(inpFim.value || '').trim()) inpFim.value = concAlvoComem;
  }
  renderJogosBuilder('novo');
  if (typeof atualizarPreviewIntervaloConcursos === 'function') {
    atualizarPreviewIntervaloConcursos();
  }

  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 40);

  if (!Array.isArray(state.usuarios) || state.usuarios.length === 0) {
    await recarregarParticipantesCadastro();
  }
}

function fecharCadastroJogos() {
  if (typeof fecharSeletorDezena === 'function') fecharSeletorDezena();
  document.getElementById('cardAdminRodada')?.classList.add('hidden');
}

async function recarregarParticipantesCadastro() {
  const notaEl = document.getElementById('prevCotasPadraoNota');
  if (notaEl) {
    notaEl.textContent = 'Carregando membros e cotas configuradas do bolão...';
  }
  try {
    if (state.bolaoId) {
      const resMembros = await apiPost({ action: 'listarMembrosBolao', bolao_id: state.bolaoId });
      if (resMembros && resMembros.success && Array.isArray(resMembros.membros)) {
        const aprovados = resMembros.membros
          .filter(m => String(m.status_membro || '').toUpperCase() === 'APROVADO')
          .map(m => ({
            id_usuario: m.id_usuario,
            nome: m.nome || 'Participante',
            papel_bolao: m.papel || 'participante',
            cota_padrao: obterCotaPadraoUsuario_(m)
          }));
        if (aprovados.length > 0) {
          state.usuarios = aprovados;
        }
      }
    }

    if ((!Array.isArray(state.usuarios) || state.usuarios.length === 0) && state.user) {
      state.usuarios = [{
        id_usuario: state.user.id_usuario,
        nome: state.user.nome || 'Administrador',
        papel_bolao: 'admin_bolao',
        cota_padrao: 1
      }];
    }
  } catch (err) {
    if (notaEl) {
      notaEl.innerHTML = `<span style="color:#f87171;">Erro ao carregar membros: ${escapeHtml(err.message || err)}</span>`;
    }
  }
  renderAdminFormRodada();
}

function aplicarCotasPadraoRodada() {
  renderAdminFormRodada();
}

function definirCotaTodosAdmin(valor) {
  const v = String(valor || '0');
  document.querySelectorAll('.select-cota-admin').forEach(s => {
    s.value = v;
  });
  recalcularPreviewRodada();
}

// =========================================================================
// CONSTRUTOR DE JOGOS + MODAL DE MULTI-SELEÇÃO (01 A 60 — 6 A 20 DEZENAS)
// =========================================================================
function obterListaJogosBuilder(modo) {
  if (modo === 'editar') {
    if (!Array.isArray(state.jogosBuilderEditar)) state.jogosBuilderEditar = [];
    return state.jogosBuilderEditar;
  }
  if (!Array.isArray(state.jogosBuilderNovo)) {
    state.jogosBuilderNovo = [[]];
  }
  return state.jogosBuilderNovo;
}

function normalizarDezenasJogo(arr) {
  const nums = [...new Set(
    (Array.isArray(arr) ? arr : [])
      .map(v => parseInt(String(v || '').replace(/\D/g, ''), 10))
      .filter(n => !isNaN(n) && n >= 1 && n <= 60)
  )].sort((a, b) => a - b).slice(0, 20);
  return nums.map(n => String(n).padStart(2, '0'));
}

function definirListaJogosBuilder(modo, lista) {
  const normalizada = Array.isArray(lista)
    ? lista.map(j => normalizarDezenasJogo(j))
    : [];

  if (modo === 'editar') {
    state.jogosBuilderEditar = normalizada;
  } else {
    state.jogosBuilderNovo = normalizada.length > 0 ? normalizada : [[]];
  }
}

function importarJogosNoBuilder(modo, jogosArrays, substituir = false) {
  const novos = (Array.isArray(jogosArrays) ? jogosArrays : [])
    .map(j => normalizarDezenasJogo(j))
    .filter(j => j.length > 0);

  if (substituir) {
    definirListaJogosBuilder(modo, novos);
  } else {
    const atuais = obterListaJogosBuilder(modo)
      .map(j => normalizarDezenasJogo(j))
      .filter(j => j.length > 0);
    definirListaJogosBuilder(modo, [...atuais, ...novos]);
  }
  renderJogosBuilder(modo);
}

function adicionarJogoBuilder(modo) {
  const lista = obterListaJogosBuilder(modo);
  lista.push([]);
  const novoIdx = lista.length - 1;
  renderJogosBuilder(modo);
  abrirSeletorDezena(modo, novoIdx, '');
}

function removerJogoBuilder(modo, jogoIdx) {
  const lista = obterListaJogosBuilder(modo);
  if (jogoIdx < 0 || jogoIdx >= lista.length) return;

  if (modo === 'novo' && lista.length === 1) {
    lista[0] = [];
  } else {
    lista.splice(jogoIdx, 1);
  }
  renderJogosBuilder(modo);
}

function limparJogoBuilder(modo, jogoIdx) {
  const lista = obterListaJogosBuilder(modo);
  if (!lista[jogoIdx]) return;
  lista[jogoIdx] = [];
  renderJogosBuilder(modo);
}

function renderJogosBuilder(modo) {
  const containerId = modo === 'editar' ? 'editJogosBuilderList' : 'jogosBuilderList';
  const container = document.getElementById(containerId);
  if (!container) return;

  const lista = obterListaJogosBuilder(modo);

  if (lista.length === 0) {
    container.innerHTML = `<div class="muted">Nenhum jogo adicionado. Toque em <strong>＋ Jogo</strong> para escolher dezenas.</div>`;
    sincronizarJogosBuilderParaTexto(modo);
    return;
  }

  container.innerHTML = lista.map((jogoRaw, jIdx) => {
    const jogo = normalizarDezenasJogo(jogoRaw);
    lista[jIdx] = jogo;
    const qtd = jogo.length;
    const statusBadge = qtd >= 6
      ? `<span class="badge badge-green">${qtd} dez.</span>`
      : (qtd > 0 ? `<span class="badge badge-amber">${qtd}/6 dez.</span>` : `<span class="badge badge-blue">Vazio</span>`);

    let corpoHtml;
    if (qtd === 0) {
      corpoHtml = `
        <button type="button" class="dezena-slot-empty-cta" onclick="abrirSeletorDezena('${modo}', ${jIdx}, '')">
          ＋ Toque para escolher as dezenas (01 a 60)
        </button>
      `;
    } else {
      const botoesDezenas = jogo.map(num => `
        <button type="button"
          class="dezena-slot-btn filled"
          onclick="abrirSeletorDezena('${modo}', ${jIdx}, '${escapeHtml(num)}')"
          title="Toque para editar as dezenas deste jogo">
          ${escapeHtml(num)}
        </button>
      `).join('');

      const btnMais = qtd < 20
        ? `<button type="button" class="dezena-slot-btn" onclick="abrirSeletorDezena('${modo}', ${jIdx}, '')" title="Adicionar ou editar dezenas">＋</button>`
        : '';

      corpoHtml = `<div class="dezena-slots-flex">${botoesDezenas}${btnMais}</div>`;
    }

    return `
      <div class="jogo-builder-card">
        <div class="jogo-builder-head">
          <div class="toolbar-inline" style="gap:6px;">
            <span class="jogo-builder-title">Jogo #${jIdx + 1}</span>
            ${statusBadge}
          </div>
          <div class="toolbar-inline" style="gap:6px;">
            <button type="button" class="btn-secondary icon-action-btn" onclick="abrirSeletorDezena('${modo}', ${jIdx}, '')">✏️ Dezenas</button>
            <button type="button" class="btn-secondary icon-action-btn" title="Limpar dezenas" onclick="limparJogoBuilder('${modo}', ${jIdx})">Limpar</button>
            <button type="button" class="btn-danger icon-action-btn" title="Remover jogo" onclick="removerJogoBuilder('${modo}', ${jIdx})">🗑️</button>
          </div>
        </div>
        ${corpoHtml}
      </div>
    `;
  }).join('');

  sincronizarJogosBuilderParaTexto(modo);
}

function extrairJogosDoBuilder(modo) {
  const lista = obterListaJogosBuilder(modo);
  const jogosValidos = [];
  const erros = [];

  lista.forEach((jogoRaw, idx) => {
    const nums = normalizarDezenasJogo(jogoRaw);
    if (nums.length === 0) return;

    if (nums.length < 6) {
      erros.push(`Jogo #${idx + 1}: tem ${nums.length} dezena(s) (mínimo 6).`);
    } else if (nums.length > 20) {
      erros.push(`Jogo #${idx + 1}: máximo de 20 dezenas.`);
    } else {
      jogosValidos.push(nums);
    }
  });

  return { jogosValidos, erros };
}

function sincronizarJogosBuilderParaTexto(modo) {
  const { jogosValidos, erros } = extrairJogosDoBuilder(modo);
  const taId = modo === 'editar' ? 'editRodadaJogosTexto' : 'rodadaJogosTexto';
  const infoId = modo === 'editar' ? 'editRodadaJogosInfo' : 'previewJogosInfo';

  const ta = document.getElementById(taId);
  if (ta) {
    ta.value = jogosValidos.map(j => j.join(' ')).join('\n');
  }

  const infoEl = document.getElementById(infoId);
  if (infoEl) {
    if (jogosValidos.length === 0 && erros.length === 0) {
      infoEl.innerHTML = 'Toque em um jogo acima para selecionar de 6 a 20 dezenas (01 a 60) ou use Foto / Câmera / Arquivo.';
    } else {
      let html = `<span style="color:#34d399;"><strong>${jogosValidos.length}</strong> jogo(s) completo(s)</span>`;
      if (erros.length > 0) {
        html += `<br/><span style="color:#fbbf24;">⚠️ ${erros.join(' | ')}</span>`;
      }
      infoEl.innerHTML = html;
    }
  }

  if (modo === 'editar') recalcularPreviewEdicaoRodada();
  else recalcularPreviewRodada();
}

// =========================================================================
// MODAL DE MULTI-SELEÇÃO DO JOGO INTEIRO (01 A 60)
// =========================================================================
function abrirSeletorDezena(modo, jogoIdx, focoValor = '') {
  const lista = obterListaJogosBuilder(modo);
  if (jogoIdx < 0 || jogoIdx >= lista.length) return;

  const selecionadas = normalizarDezenasJogo(lista[jogoIdx]);
  state.dezenaPickerAlvo = {
    modo,
    jogoIdx,
    selecionadas,
    focoValor: focoValor ? String(focoValor).padStart(2, '0') : ''
  };

  renderModalSeletorDezenas();
  document.getElementById('dezenaPickerModal')?.classList.remove('hidden');
}

function renderModalSeletorDezenas() {
  const alvo = state.dezenaPickerAlvo;
  if (!alvo) return;

  const ehResultado = alvo.modo === 'resultado';
  const maxDez = ehResultado ? 6 : 20;
  const selecionadas = normalizarDezenasJogo(alvo.selecionadas).slice(0, maxDez);
  alvo.selecionadas = selecionadas;
  const setSel = new Set(selecionadas);
  const qtd = selecionadas.length;

  const titleEl = document.getElementById('dezenaPickerTitle');
  const subEl = document.getElementById('dezenaPickerSub');
  const barEl = document.getElementById('dezenaPickerSelectedBar');
  const gridEl = document.getElementById('dezenaPickerGrid');
  const avisoEl = document.getElementById('dezenaPickerAviso');
  const btnOk = document.getElementById('btnConfirmarDezenasModal');

  if (titleEl) {
    titleEl.textContent = ehResultado
      ? `Resultado Oficial • Dezenas (${qtd}/6)`
      : `Jogo #${alvo.jogoIdx + 1} • Dezenas (${qtd})`;
  }
  if (subEl) {
    subEl.textContent = ehResultado
      ? 'Marque exatamente as 6 dezenas sorteadas (01 a 60)'
      : 'Toque nos números para marcar ou desmarcar (de 6 até 20 dezenas)';
  }

  if (barEl) {
    if (qtd === 0) {
      barEl.innerHTML = '<span class="muted" style="font-size:0.8rem;">Nenhuma dezena selecionada ainda</span>';
    } else {
      barEl.innerHTML = selecionadas.map(n => `
        <button type="button" class="dezena-selected-pill" onclick="alternarDezenaModal('${n}')" title="Toque para remover ${n}">
          ${n}
        </button>
      `).join('');
    }
  }

  if (gridEl) {
    let botoes = '';
    for (let n = 1; n <= 60; n++) {
      const numStr = String(n).padStart(2, '0');
      const isSelected = setSel.has(numStr);
      const isFocus = alvo.focoValor && alvo.focoValor === numStr;
      botoes += `
        <button type="button"
          class="dezena-cal-btn ${isSelected ? 'selected' : ''} ${isFocus ? 'active-focus' : ''}"
          onclick="alternarDezenaModal('${numStr}')">
          ${numStr}
        </button>
      `;
    }
    gridEl.innerHTML = botoes;
  }

  if (avisoEl) {
    if (ehResultado) {
      if (qtd < 6) {
        avisoEl.innerHTML = `<span style="color:#fbbf24;">Falta(m) <strong>${6 - qtd}</strong> dezena(s) para completar as 6 dezenas sorteadas.</span>`;
      } else {
        avisoEl.innerHTML = `<span style="color:#34d399;">✓ 6 dezenas selecionadas. Toque em <strong>Confirmar</strong>.</span>`;
      }
    } else if (qtd === 0) {
      avisoEl.innerHTML = 'Escolha 6 dezenas (jogo simples) ou mais dezenas (até 20).';
    } else if (qtd < 6) {
      avisoEl.innerHTML = `<span style="color:#fbbf24;">Falta(m) <strong>${6 - qtd}</strong> dezena(s) para completar um jogo mínimo de 6.</span>`;
    } else {
      avisoEl.innerHTML = `<span style="color:#34d399;">✓ Jogo de <strong>${qtd} dezenas</strong> pronto. Toque em <strong>Confirmar</strong>.</span>`;
    }
  }

  if (btnOk) {
    btnOk.disabled = ehResultado ? (qtd !== 6) : (qtd > 0 && qtd < 6);
    btnOk.textContent = qtd >= 6 ? `Confirmar (${qtd})` : 'Confirmar';
  }
}

function alternarDezenaModal(numStr) {
  const alvo = state.dezenaPickerAlvo;
  if (!alvo) return;
  const ehResultado = alvo.modo === 'resultado';
  const maxDez = ehResultado ? 6 : 20;
  const n = String(numStr).padStart(2, '0');
  const idx = alvo.selecionadas.indexOf(n);

  if (idx >= 0) {
    alvo.selecionadas.splice(idx, 1);
  } else {
    if (alvo.selecionadas.length >= maxDez) {
      const avisoEl = document.getElementById('dezenaPickerAviso');
      if (avisoEl) {
        avisoEl.innerHTML = ehResultado
          ? '<span style="color:#f87171;">Um resultado da Mega-Sena tem exatamente 6 dezenas. Desmarque uma para trocar.</span>'
          : '<span style="color:#f87171;">Limite máximo de 20 dezenas por jogo atingido.</span>';
      }
      return;
    }
    alvo.selecionadas.push(n);
  }

  alvo.focoValor = '';
  renderModalSeletorDezenas();
}

function confirmarDezenasSelecionadas() {
  const alvo = state.dezenaPickerAlvo;
  if (!alvo) return;

  const selecionadas = normalizarDezenasJogo(alvo.selecionadas);

  if (alvo.modo === 'resultado') {
    if (selecionadas.length !== 6) return;
    const inp = document.getElementById('editResDezenasTexto');
    if (inp) inp.value = selecionadas.join(' ');
    fecharSeletorDezena();
    sincronizarPreviewDezenasResultado();
    return;
  }

  if (selecionadas.length > 0 && selecionadas.length < 6) return;

  const lista = obterListaJogosBuilder(alvo.modo);
  lista[alvo.jogoIdx] = selecionadas;

  fecharSeletorDezena();
  renderJogosBuilder(alvo.modo);
}

function limparDezenaSelecionada() {
  const alvo = state.dezenaPickerAlvo;
  if (!alvo) return;
  alvo.selecionadas = [];
  alvo.focoValor = '';
  renderModalSeletorDezenas();
}

function fecharSeletorDezena() {
  document.getElementById('dezenaPickerModal')?.classList.add('hidden');
  state.dezenaPickerAlvo = null;
}

// =========================================================================
// FORMULÁRIO DE NOVO CONCURSO / CADASTRO DE JOGOS
// =========================================================================
function renderAdminFormRodada() {
  const bolao = obterBolaoAtivoLocal();
  const badgeRodada = document.getElementById('adminRodadaBolaoBadge');
  if (badgeRodada) badgeRodada.textContent = bolao ? bolao.nome : '';

  const notaEl = document.getElementById('prevCotasPadraoNota');
  const participantes = obterParticipantesPadraoBolao_();
  const ehComemFixo = typeof bolaoEhComemorativoFixo_ === 'function' && bolaoEhComemorativoFixo_(bolao);
  const valorCotaFixa = ehComemFixo ? obterValorCotaFixaBolao_(bolao) : 0;

  if (notaEl) {
    if (ehComemFixo) {
      notaEl.innerHTML = `🎉 <strong>Bolão Comemorativo</strong> (cota fixa de <strong>${formatBRL(valorCotaFixa)}</strong>): esta rodada salva os jogos e concursos para conferência <strong>sem gerar cobrança extra</strong> aos membros (eles já pagam pelas cotas fixas).`;
    } else if (!Array.isArray(state.usuarios) || state.usuarios.length === 0) {
      notaEl.innerHTML = `Nenhum membro carregado. <button type="button" class="btn-secondary icon-action-btn" style="margin-left:6px;" onclick="recarregarParticipantesCadastro()">↻ Carregar membros</button>`;
    } else if (participantes.length === 0) {
      notaEl.innerHTML = `Nenhum membro possui cota maior que 0 neste bolão. Configure as cotas em <strong>Admin → Bolões → Membros</strong>.`;
    } else {
      notaEl.innerHTML = `Rateio automático pelas cotas configuradas de <strong>${participantes.length} membro(s)</strong> neste bolão (<strong>Admin → Bolões → Membros</strong>). Alterações de cota valem apenas para rodadas futuras.`;
    }
  }

  recalcularPreviewRodada();
}

function aoDigitarValorManualNovaRodada() {
  state.valorRodadaEditadoManualmente = true;
  recalcularPreviewRodada();
}

function aplicarValorEstimadoNovaRodada(valorNum) {
  const inp = document.getElementById('rodadaValorTotal');
  if (!inp) return;
  const v = Number((Number(valorNum) || 0).toFixed(2));
  if (v > 0) {
    inp.value = v.toFixed(2).replace('.', ',');
    state.valorRodadaEditadoManualmente = false;
    recalcularPreviewRodada();
  }
}

function recalcularPreviewRodada() {
  const bolao = obterBolaoAtivoLocal();
  const ehComemFixo = typeof bolaoEhComemorativoFixo_ === 'function' && bolaoEhComemorativoFixo_(bolao);
  const valorCotaFixa = ehComemFixo ? obterValorCotaFixaBolao_(bolao) : 0;
  const ehFrequente = !ehComemFixo && String((bolao && bolao.tipo) || 'FREQUENTE').toUpperCase() === 'FREQUENTE';
  const valorJogoBase = ehFrequente && typeof obterValorJogoBaseBolao_ === 'function'
    ? obterValorJogoBaseBolao_(bolao)
    : 0;

  // Estimativa automática para bolões frequentes usando o valor configurado por jogo de 6 dezenas
  const estEl = document.getElementById('prevValorEstimadoJogos');
  const concIniPre = parseInt(String(document.getElementById('rodadaConcurso')?.value || '').replace(/\D/g, ''), 10);
  const concFimPre = parseInt(String(document.getElementById('rodadaConcursoFim')?.value || '').replace(/\D/g, ''), 10);
  const qtdConcPre = (!isNaN(concIniPre) && concIniPre > 0)
    ? ((!isNaN(concFimPre) && concFimPre >= concIniPre && (concFimPre - concIniPre) < 50) ? (concFimPre - concIniPre + 1) : 1)
    : 1;

  if (ehFrequente && valorJogoBase > 0 && typeof calcularCustoListaJogos_ === 'function') {
    const { jogosValidos } = extrairJogosDoBuilder('novo');
    const custo = calcularCustoListaJogos_(jogosValidos, valorJogoBase, qtdConcPre);
    const valInp = document.getElementById('rodadaValorTotal');
    if (custo.valorTotal > 0 && valInp && !state.valorRodadaEditadoManualmente && Number(state.ocrValorAcumulado || 0) <= 0) {
      valInp.value = custo.valorTotal.toFixed(2).replace('.', ',');
    }
    if (estEl) {
      if (custo.totalJogos > 0) {
        const valAtualDigitado = parseNumeroBR(valInp ? valInp.value : 0);
        const difere = Math.abs(valAtualDigitado - custo.valorTotal) > 0.009;
        estEl.innerHTML = `💡 Base <strong>${formatBRL(valorJogoBase)}</strong>/jogo (6 dez.): ${custo.totalJogos} jogo(s) (${custo.totalApostasSimples} aposta${custo.totalApostasSimples > 1 ? 's' : ''}) × ${qtdConcPre} conc. = <strong style="color:#34d399;">${formatBRL(custo.valorTotal)}</strong>` +
          (difere ? ` <button type="button" class="btn-secondary icon-action-btn" style="margin-left:6px;" onclick="aplicarValorEstimadoNovaRodada(${custo.valorTotal})">Usar ${formatBRL(custo.valorTotal)}</button>` : '');
      } else {
        estEl.innerHTML = `💡 Jogo de 6 dezenas configurado neste bolão: <strong>${formatBRL(valorJogoBase)}</strong> (editável em Admin → Bolões).`;
      }
    }
  } else if (estEl) {
    estEl.innerHTML = '';
  }

  const participantes = obterParticipantesPadraoBolao_();
  const valorTotal = parseNumeroBR(document.getElementById('rodadaValorTotal')?.value);
  const concIni = parseInt(String(document.getElementById('rodadaConcurso')?.value || '').replace(/\D/g, ''), 10);
  const concFimRaw = parseInt(String(document.getElementById('rodadaConcursoFim')?.value || '').replace(/\D/g, ''), 10);
  const concFimInvalido = !isNaN(concIni) && concIni > 0 && !isNaN(concFimRaw) && concFimRaw > 0 && concFimRaw < concIni;

  const totalCotas = Number(participantes.reduce((acc, p) => acc + p.fracao_cota, 0).toFixed(2));
  const ehInteiro = totalCotas > 0 && (Math.round(totalCotas * 100) % 100 === 0);

  const totalEl = document.getElementById('prevTotalCotas');
  const statusEl = document.getElementById('prevStatusCotas');
  const btn = document.getElementById('btnCriarRodada');
  const hintEl = document.getElementById('prevSalvarHint');
  if (!totalEl || !statusEl || !btn) return;

  totalEl.textContent = totalCotas.toString().replace('.', ',');

  let motivoBloqueio = '';
  if (ehComemFixo) {
    if (isNaN(concIni) || concIni <= 0) {
      statusEl.className = 'badge badge-blue';
      statusEl.textContent = 'Informe conc.';
      motivoBloqueio = 'Informe o Concurso Inicial (e Final, se for Teimosinha) para gerar a descrição da rodada.';
      btn.disabled = true;
    } else if (concFimInvalido) {
      statusEl.className = 'badge badge-red';
      statusEl.textContent = 'Conc. inválido';
      motivoBloqueio = 'O Concurso Final não pode ser menor que o Concurso Inicial.';
      btn.disabled = true;
    } else if (valorTotal <= 0) {
      statusEl.className = 'badge badge-amber';
      statusEl.textContent = 'Sem valor';
      motivoBloqueio = 'Informe o Valor Total gasto nos jogos desta rodada para liberar o botão Salvar Rodada.';
      btn.disabled = true;
    } else {
      statusEl.className = 'badge badge-green';
      statusEl.textContent = 'Cota Fixa ✓';
      btn.disabled = false;
    }

    if (hintEl) {
      hintEl.innerHTML = motivoBloqueio
        ? `<span style="color:#fbbf24;">💡 ${motivoBloqueio}</span>`
        : '';
    }

    document.getElementById('prevValorInteira').textContent = formatBRL(valorCotaFixa);
    document.getElementById('prevValorMeia').textContent = formatBRL(valorCotaFixa / 2);
    return;
  }

  if (totalCotas === 0) {
    statusEl.className = 'badge badge-red';
    statusEl.textContent = 'Sem cotas';
    motivoBloqueio = 'Configure a cota padrão dos membros em Admin → Bolões → Membros para liberar o rateio automático.';
    btn.disabled = true;
  } else if (!ehInteiro) {
    statusEl.className = 'badge badge-amber';
    statusEl.textContent = 'Meia sem par';
    motivoBloqueio = 'A soma das cotas do bolão está fracionada. Ajuste em Admin → Bolões → Membros para fechar um número inteiro.';
    btn.disabled = true;
  } else if (isNaN(concIni) || concIni <= 0) {
    statusEl.className = 'badge badge-blue';
    statusEl.textContent = 'Informe conc.';
    motivoBloqueio = 'Informe o Concurso Inicial (e Final, se for Teimosinha) para gerar a descrição da rodada.';
    btn.disabled = true;
  } else if (concFimInvalido) {
    statusEl.className = 'badge badge-red';
    statusEl.textContent = 'Conc. inválido';
    motivoBloqueio = 'O Concurso Final não pode ser menor que o Concurso Inicial.';
    btn.disabled = true;
  } else if (valorTotal <= 0) {
    statusEl.className = 'badge badge-amber';
    statusEl.textContent = 'Sem valor';
    motivoBloqueio = 'Informe o Valor Total gasto na rodada (ex.: 72,00) para liberar o botão Salvar Rodada.';
    btn.disabled = true;
  } else {
    statusEl.className = 'badge badge-green';
    statusEl.textContent = 'OK ✓';
    btn.disabled = false;
  }

  if (hintEl) {
    hintEl.innerHTML = motivoBloqueio
      ? `<span style="color:#fbbf24;">💡 ${motivoBloqueio}</span>`
      : '';
  }

  const valorCota = ehInteiro && valorTotal > 0 ? valorTotal / totalCotas : 0;
  document.getElementById('prevValorInteira').textContent = formatBRL(valorCota);
  document.getElementById('prevValorMeia').textContent = formatBRL(valorCota / 2);
}

function limparFormularioRodada() {
  document.getElementById('rodadaDescricao').value = '';
  document.getElementById('rodadaConcurso').value = '';
  document.getElementById('rodadaConcursoFim').value = '';
  document.getElementById('rodadaDataBilhete').value = '';
  document.getElementById('rodadaValorTotal').value = '';
  document.getElementById('rodadaJogosTexto').value = '';
  document.getElementById('previewIntervaloConcursos').innerHTML = '';
  document.getElementById('bilheteOcrFeedback').innerHTML = '';

  const fotosWrap = document.getElementById('bilheteOcrFotosWrap');
  if (fotosWrap) {
    fotosWrap.innerHTML = '';
    fotosWrap.classList.add('hidden');
  }
  const chips = document.getElementById('bilheteOcrResumo');
  if (chips) {
    chips.innerHTML = '';
    chips.classList.add('hidden');
  }
  document.getElementById('detalhesBilheteBruto')?.classList.add('hidden');

  state.ocrFotosLidas = 0;
  state.ocrValorAcumulado = 0;
  state.valorRodadaEditadoManualmente = false;
  state.ocrLogsAcumulados = [];
  state.jogosBuilderNovo = [[]];

  renderAdminFormRodada();
  renderJogosBuilder('novo');
  recalcularPreviewRodada();
}

function cancelarCadastroRodada() {
  const desc = document.getElementById('rodadaDescricao').value.trim();
  const conc = document.getElementById('rodadaConcurso').value.trim();
  const concFim = document.getElementById('rodadaConcursoFim').value.trim();
  const dataBil = document.getElementById('rodadaDataBilhete').value.trim();
  const val = document.getElementById('rodadaValorTotal').value.trim();
  const temDezena = obterListaJogosBuilder('novo').some(j => j.length > 0);

  if ((desc || conc || concFim || dataBil || val || temDezena || state.ocrFotosLidas > 0) && !confirm('Cancelar e limpar os campos desta rodada?')) {
    return;
  }

  limparFormularioRodada();
  document.getElementById('adminRodadaFeedback').innerHTML = '';
  fecharCadastroJogos();
}

async function criarNovaRodada() {
  const concursoIniRaw = document.getElementById('rodadaConcurso').value.trim();
  const concursoFimRaw = document.getElementById('rodadaConcursoFim').value.trim();
  const dataBilheteRaw = document.getElementById('rodadaDataBilhete').value.trim();
  const dataBilhete = typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataBilheteRaw) : dataBilheteRaw;
  const valorTotal = parseNumeroBR(document.getElementById('rodadaValorTotal').value);

  const { jogosValidos, erros } = extrairJogosDoBuilder('novo');
  if (erros.length > 0) {
    showMsg('adminRodadaFeedback', 'Corrija os jogos: ' + erros.join(' | '), 'err');
    return;
  }

  const iniNum = parseInt(concursoIniRaw.replace(/\D/g, ''), 10);
  const fimNum = parseInt((concursoFimRaw || concursoIniRaw).replace(/\D/g, ''), 10);
  if (isNaN(iniNum) || iniNum <= 0) {
    showMsg('adminRodadaFeedback', 'Informe o número do concurso inicial.', 'err');
    return;
  }
  if (!isNaN(fimNum) && fimNum < iniNum) {
    showMsg('adminRodadaFeedback', `Concurso final (${fimNum}) não pode ser menor que o inicial (${iniNum}).`, 'err');
    return;
  }
  const fimFinal = (!isNaN(fimNum) && fimNum > 0) ? fimNum : iniNum;
  if ((fimFinal - iniNum + 1) > 50) {
    showMsg('adminRodadaFeedback', 'Intervalo de concursos muito grande (máximo 50).', 'err');
    return;
  }

  const concursos = [];
  for (let c = iniNum; c <= fimFinal; c++) concursos.push(String(c));

  const descricao = typeof formatarDescricaoRodadaConcursos_ === 'function'
    ? formatarDescricaoRodadaConcursos_(iniNum, fimFinal)
    : `${iniNum} a ${fimFinal}`;

  const participantes = obterParticipantesPadraoBolao_();
  const ehComemFixo = typeof bolaoEhComemorativoFixo_ === 'function' && bolaoEhComemorativoFixo_();
  if (valorTotal <= 0 || (!ehComemFixo && participantes.length === 0)) {
    showMsg('adminRodadaFeedback', 'Informe o valor total e configure as cotas dos membros do bolão.', 'err');
    return;
  }

  const btn = document.getElementById('btnCriarRodada');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  try {
    const res = await apiPost({
      action: 'criarRodada',
      adminId: state.user.id_usuario,
      descricao,
      valorTotal,
      concurso: concursos[0],
      concurso_inicio: concursos[0],
      concurso_fim: concursos[concursos.length - 1],
      concursos,
      data_bilhete: dataBilhete,
      jogos: jogosValidos,
      participantes,
      agrupar_mesmo_intervalo: true
    });
    if (res.success) {
      limparFormularioRodada();
      fecharCadastroJogos();
      await carregarDashboard();
      alert(res.message || `Rodada ${descricao} salva com sucesso!`);
    } else {
      showMsg('adminRodadaFeedback', res.message || 'Erro ao salvar rodada.', 'err');
    }
  } catch (err) {
    showMsg('adminRodadaFeedback', err.message, 'err');
  } finally {
    btn.textContent = 'Salvar Rodada';
    recalcularPreviewRodada();
  }
}

// =========================================================================
// PAINEL ADMINISTRATIVO UNIFICADO (PENDENTES + LISTA ÚNICA DE BOLÕES)
// =========================================================================
async function carregarPainelFase4() {
  if (!usuarioEhAdminNoBolao() || !state.bolaoId) return;
  document.getElementById('btnAbrirModalCriarBolao')?.classList.toggle('hidden', !usuarioEhSuperAdmin());
  await Promise.all([
    carregarSolicitacoesPendentes(),
    carregarBoloesAdmin()
  ]);
}

async function carregarSolicitacoesPendentes() {
  const alvo = document.getElementById('listaSolicitacoesPendentes');
  if (!state.bolaoId || !usuarioEhAdminNoBolao()) return;
  if (alvo) alvo.innerHTML = '<div class="muted">Carregando...</div>';
  try {
    const res = await apiPost({ action: 'listarPendentes', bolao_id: state.bolaoId });
    if (!res.success) throw new Error(res.message || 'Erro ao listar solicitações.');
    renderSolicitacoesPendentes(res.pendentes || []);
  } catch (err) {
    if (alvo) alvo.innerHTML = `<div class="alert alert-err">${escapeHtml(err.message || err)}</div>`;
  }
}

function renderSolicitacoesPendentes(lista) {
  const alvo = document.getElementById('listaSolicitacoesPendentes');
  const badge = document.getElementById('pendentesAdminBadge');
  if (badge) badge.textContent = String(lista.length);
  if (!alvo) return;
  if (!lista.length) {
    alvo.innerHTML = '<div class="muted">Nenhuma solicitação pendente.</div>';
    return;
  }
  alvo.innerHTML = lista.map(item => {
    const vinculo = encodeURIComponent(String(item.id_vinculo || ''));
    return `
      <div class="admin-item">
        <div class="admin-item-top">
          <div>
            <strong>${escapeHtml(item.nome || 'Participante')}</strong>
            <div class="admin-item-meta">${escapeHtml(item.telefone || '—')} • ${escapeHtml(fmtDataAdmin_(item.data_solicitacao, '—'))}</div>
          </div>
          <span class="badge badge-amber">PENDENTE</span>
        </div>
        <div class="admin-item-actions">
          <button class="btn-primary btn-sm" onclick="decidirSolicitacaoAdmin('${vinculo}','APROVADO')">✓ Aprovar</button>
          <button class="btn-danger btn-sm" onclick="decidirSolicitacaoAdmin('${vinculo}','RECUSADO')">✕ Recusar</button>
        </div>
      </div>`;
  }).join('');
}

async function decidirSolicitacaoAdmin(idEncoded, decisao) {
  const idVinculo = decodeURIComponent(String(idEncoded || ''));
  if (decisao === 'RECUSADO' && !confirm('Confirma a recusa desta solicitação?')) return;
  const notificar = confirm('Enviar notificação Push ao participante?');
  try {
    const res = await apiPost({
      action: 'decidirSolicitacao',
      bolao_id: state.bolaoId,
      id_vinculo: idVinculo,
      decisao,
      notificar
    });
    if (!res.success) throw new Error(res.message || 'Erro ao processar.');
    showMsg('feedbackSolicitacoesAdmin', res.message || 'Atualizado.', 'ok');
    if (decisao === 'APROVADO') {
      await carregarDashboard();
    } else {
      await carregarSolicitacoesPendentes();
      await carregarMembrosDoBolao(state.bolaoId, true);
    }
  } catch (err) {
    showMsg('feedbackSolicitacoesAdmin', err.message || String(err), 'err');
  }
}

// =========================================================================
// MODAL DE CRIAR NOVO BOLÃO
// =========================================================================
function aoTrocarTipoNovoBolao() {
  const tipo = String(document.getElementById('novoBolaoTipo')?.value || 'COMEMORATIVO').toUpperCase();
  document.getElementById('wrapNovoBolaoValorCota')?.classList.toggle('hidden', tipo !== 'COMEMORATIVO');
  document.getElementById('wrapNovoBolaoConcursoAlvo')?.classList.toggle('hidden', tipo !== 'COMEMORATIVO');
  document.getElementById('wrapNovoBolaoValorJogo')?.classList.toggle('hidden', tipo !== 'FREQUENTE');
  if (tipo === 'FREQUENTE') {
    const inpJ = document.getElementById('novoBolaoValorJogoBase');
    if (inpJ && !String(inpJ.value || '').trim()) inpJ.value = '6,00';
  }
}

function abrirModalCriarBolao() {
  if (!usuarioEhSuperAdmin()) return;
  ['novoBolaoNome', 'novoBolaoAdminTelefone', 'novoBolaoRecebedor', 'novoBolaoPix', 'novoBolaoPasta', 'novoBolaoValorCotaFixa', 'novoBolaoConcursoAlvo']
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  const valJogoEl = document.getElementById('novoBolaoValorJogoBase');
  if (valJogoEl) valJogoEl.value = '6,00';
  const tipoEl = document.getElementById('novoBolaoTipo');
  if (tipoEl) tipoEl.value = 'COMEMORATIVO';
  aoTrocarTipoNovoBolao();
  const corEl = document.getElementById('novoBolaoCor');
  if (corEl) corEl.value = '#10b981';
  const fb = document.getElementById('feedbackCriarBolaoAdmin');
  if (fb) fb.innerHTML = '';
  document.getElementById('criarBolaoModal')?.classList.remove('hidden');
}

function fecharModalCriarBolao() {
  document.getElementById('criarBolaoModal')?.classList.add('hidden');
}

async function criarBolaoAdmin() {
  const tipo = String(document.getElementById('novoBolaoTipo').value || 'COMEMORATIVO').toUpperCase();
  const valorCotaFixa = tipo === 'COMEMORATIVO'
    ? parseNumeroBR(document.getElementById('novoBolaoValorCotaFixa')?.value)
    : 0;
  const concursoAlvo = tipo === 'COMEMORATIVO'
    ? String(document.getElementById('novoBolaoConcursoAlvo')?.value || '').replace(/\D/g, '')
    : '';
  const valorJogoBase = tipo === 'FREQUENTE'
    ? parseNumeroBR(document.getElementById('novoBolaoValorJogoBase')?.value || '6,00')
    : 0;

  if (tipo === 'COMEMORATIVO' && valorCotaFixa <= 0) {
    showMsg('feedbackCriarBolaoAdmin', 'Informe o Valor da Cota Fixa (R$) para bolões comemorativos (ex: 20,00).', 'err');
    return;
  }
  if (tipo === 'FREQUENTE' && valorJogoBase <= 0) {
    showMsg('feedbackCriarBolaoAdmin', 'Informe o Valor do Jogo de 6 dezenas (R$) para bolões frequentes (ex: 6,00).', 'err');
    return;
  }

  const payload = {
    action: 'criarBolao',
    nome: document.getElementById('novoBolaoNome').value.trim(),
    tipo,
    valor_cota_fixa: valorCotaFixa,
    concurso_alvo: concursoAlvo,
    valor_jogo_base: valorJogoBase,
    cor_tema: normalizarHexCor6(document.getElementById('novoBolaoCor').value, '#10b981'),
    admin_telefone: document.getElementById('novoBolaoAdminTelefone').value.trim(),
    recebedor_nome: document.getElementById('novoBolaoRecebedor').value.trim(),
    chave_pix: document.getElementById('novoBolaoPix').value.trim(),
    pasta_drive: document.getElementById('novoBolaoPasta').value.trim()
  };

  const btn = document.getElementById('btnConfirmarCriarBolao');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Criando...';
  }

  try {
    const res = await apiPost(payload);
    if (!res.success) throw new Error(res.message || 'Erro ao criar bolão.');

    fecharModalCriarBolao();
    showMsg(
      'feedbackEditarBolaoAdmin',
      `✅ ${escapeHtml(res.message || 'Bolão criado.')} Código: <strong>${escapeHtml((res.bolao && res.bolao.codigo_convite) || '')}</strong>`,
      'ok'
    );
    await atualizarListaBoloesUsuario();
    await carregarBoloesAdmin();
  } catch (err) {
    showMsg('feedbackCriarBolaoAdmin', err.message || String(err), 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Criar bolão';
    }
  }
}

async function atualizarListaBoloesUsuario() {
  const res = await apiPost({ action: 'getMeusBoloes' });
  if (res && res.success && Array.isArray(res.boloes)) {
    state.boloes = res.boloes;
    atualizarIdentidadeBolao();
  }
}

// =========================================================================
// LISTA ÚNICA DE BOLÕES (COM CONFIG, PIX, CONVITE E MEMBROS DENTRO DE CADA UM)
// =========================================================================
function montarLinkConvitePorCodigo(codigo) {
  if (!codigo) return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('convite', codigo);
  return url.toString();
}

async function carregarBoloesAdmin(bolaoIdManterAberto) {
  const alvo = document.getElementById('listaBoloesAdmin');
  if (!usuarioEhAdminNoBolao()) return;
  if (alvo) alvo.innerHTML = '<div class="muted">Carregando...</div>';

  try {
    let lista = [];
    const res = await apiPost({ action: 'listarBoloesAdmin' });

    if (res && res.success && Array.isArray(res.boloes)) {
      lista = res.boloes;
    } else {
      const meusAdmin = (state.boloes || []).filter(b =>
        String(b.status_membro || '').toUpperCase() === 'APROVADO' &&
        String(b.papel || '').toLowerCase() === 'admin_bolao'
      );
      const detalhes = await Promise.all(
        meusAdmin.map(b => apiPost({ action: 'obterConfigAdminBolao', bolao_id: b.bolao_id }).catch(() => null))
      );
      lista = detalhes.filter(d => d && d.success && d.bolao).map(d => d.bolao);
    }

    lista.sort((a, b) => {
      const aAtivo = String(a.bolao_id) === String(state.bolaoId) ? 0 : 1;
      const bAtivo = String(b.bolao_id) === String(state.bolaoId) ? 0 : 1;
      if (aAtivo !== bAtivo) return aAtivo - bAtivo;
      const aSt = String(a.status || 'ATIVO').toUpperCase() === 'ATIVO' ? 0 : 1;
      const bSt = String(b.status || 'ATIVO').toUpperCase() === 'ATIVO' ? 0 : 1;
      if (aSt !== bSt) return aSt - bSt;
      return String(a.nome || '').localeCompare(String(b.nome || ''));
    });

    state.boloesAdmin = lista;
    renderBoloesAdmin(bolaoIdManterAberto);

    const idAbrirMembros = bolaoIdManterAberto && lista.some(b => String(b.bolao_id) === String(bolaoIdManterAberto))
      ? String(bolaoIdManterAberto)
      : (lista.some(b => String(b.bolao_id) === String(state.bolaoId))
          ? String(state.bolaoId)
          : (lista.length > 0 ? String(lista[0].bolao_id) : ''));

    if (idAbrirMembros) {
      await carregarMembrosDoBolao(idAbrirMembros, true);
    }
  } catch (err) {
    if (alvo) alvo.innerHTML = `<div class="alert alert-err">${escapeHtml(err.message || err)}</div>`;
  }
}

function aoTrocarTipoEditBolao(idEnc) {
  const sel = document.getElementById('editBolaoTipo_' + idEnc);
  const wrapCota = document.getElementById('wrapEditBolaoValorCota_' + idEnc);
  const wrapConc = document.getElementById('wrapEditBolaoConcursoAlvo_' + idEnc);
  const wrapJogo = document.getElementById('wrapEditBolaoValorJogo_' + idEnc);
  if (!sel) return;
  const tipo = String(sel.value || '').toUpperCase();
  if (wrapCota) wrapCota.classList.toggle('hidden', tipo !== 'COMEMORATIVO');
  if (wrapConc) wrapConc.classList.toggle('hidden', tipo !== 'COMEMORATIVO');
  if (wrapJogo) wrapJogo.classList.toggle('hidden', tipo !== 'FREQUENTE');
  if (tipo === 'FREQUENTE') {
    const inpJ = document.getElementById('editBolaoValorJogo_' + idEnc);
    if (inpJ && !String(inpJ.value || '').trim()) inpJ.value = '6,00';
  }
}

function renderBoloesAdmin(bolaoIdManterAberto) {
  const alvo = document.getElementById('listaBoloesAdmin');
  if (!alvo) return;
  if (!state.boloesAdmin.length) {
    alvo.innerHTML = '<div class="muted">Nenhum bolão disponível para edição.</div>';
    return;
  }

  const isSuper = usuarioEhSuperAdmin();
  const idFoco = String(bolaoIdManterAberto || '').trim();

  alvo.innerHTML = state.boloesAdmin.map((b, idx) => {
    const idEnc = encodeURIComponent(String(b.bolao_id || ''));
    const cor = normalizarHexCor6(b.cor_tema, '#10b981');
    const isAtual = String(b.bolao_id) === String(state.bolaoId);
    const iniciarAberto = idFoco
      ? String(b.bolao_id) === idFoco
      : (isAtual || (idx === 0 && !state.boloesAdmin.some(x => String(x.bolao_id) === String(state.bolaoId))));
    const statusUpper = String(b.status || 'ATIVO').toUpperCase();
    const ehComemorativo = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO';
    const valorCotaFixa = parseNumeroBR(b.valor_cota_fixa);
    const valorCotaStr = valorCotaFixa > 0 ? valorCotaFixa.toFixed(2).replace('.', ',') : '';
    const concursoAlvoStr = ehComemorativo ? String(b.concurso_alvo || '').replace(/\D/g, '') : '';
    const valorJogoRaw = parseNumeroBR(b.valor_jogo_base);
    const valorJogoBase = valorJogoRaw > 0 ? valorJogoRaw : (!ehComemorativo ? 6 : 0);
    const valorJogoStr = valorJogoBase > 0 ? valorJogoBase.toFixed(2).replace('.', ',') : '6,00';
    const linkConvite = montarLinkConvitePorCodigo(b.codigo_convite);

    const badgeAtual = isAtual ? `<span class="badge badge-blue">ATUAL</span>` : '';
    const badgeConcursoAlvo = (ehComemorativo && concursoAlvoStr)
      ? `<span class="valor-jogo-pill">Conc. ${escapeHtml(concursoAlvoStr)}</span>`
      : '';
    const badgeCota = (ehComemorativo && valorCotaFixa > 0)
      ? `<span class="cota-fixa-pill">Cota ${formatBRL(valorCotaFixa)}</span>${badgeConcursoAlvo}`
      : (!ehComemorativo && valorJogoBase > 0
          ? `<span class="valor-jogo-pill">Jogo ${formatBRL(valorJogoBase)}</span>`
          : badgeConcursoAlvo);
    const badgeStatus = `<span class="badge ${statusUpper === 'ATIVO' ? 'badge-green' : 'badge-amber'}">${escapeHtml(statusUpper)}</span>`;

    return `
      <details id="accordionBolao_${idEnc}" class="bolao-config-accordion" style="--card-accent:${escapeHtml(cor)}" ${iniciarAberto ? 'open' : ''} ontoggle="aoAlternarAcordeaoBolao(this, '${idEnc}')">
        <summary>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="concurso-chevron">▸</span>
            <strong>🍀 ${escapeHtml(b.nome)}</strong>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${badgeCota}
            ${badgeAtual}
            ${badgeStatus}
          </div>
        </summary>

        <div class="bolao-config-body">
          <div class="admin-form-grid">
            <div><label>Nome</label><input id="editBolaoNome_${idEnc}" value="${escapeHtml(b.nome)}" /></div>
            <div>
              <label>Tipo</label>
              <select id="editBolaoTipo_${idEnc}" onchange="aoTrocarTipoEditBolao('${idEnc}')">
                <option value="FREQUENTE" ${!ehComemorativo ? 'selected' : ''}>Frequente</option>
                <option value="COMEMORATIVO" ${ehComemorativo ? 'selected' : ''}>Comemorativo</option>
              </select>
            </div>
            <div id="wrapEditBolaoValorCota_${idEnc}" class="${ehComemorativo ? '' : 'hidden'}">
              <label>Valor da Cota Fixa (R$)</label>
              <input id="editBolaoValorCota_${idEnc}" type="text" inputmode="decimal" placeholder="Ex: 20,00" value="${escapeHtml(valorCotaStr)}" />
            </div>
            <div id="wrapEditBolaoConcursoAlvo_${idEnc}" class="${ehComemorativo ? '' : 'hidden'}">
              <label>Concurso Único (Mega-Sena)</label>
              <input id="editBolaoConcursoAlvo_${idEnc}" type="number" inputmode="numeric" min="1" placeholder="Ex: 2955" value="${escapeHtml(concursoAlvoStr)}" />
            </div>
            <div id="wrapEditBolaoValorJogo_${idEnc}" class="${!ehComemorativo ? '' : 'hidden'}">
              <label>Valor do Jogo 6 dez. (R$)</label>
              <input id="editBolaoValorJogo_${idEnc}" type="text" inputmode="decimal" placeholder="Ex: 6,00" value="${escapeHtml(valorJogoStr)}" />
            </div>
            <div>
              <label>Cor do Card</label>
              <input id="editBolaoCor_${idEnc}" type="color" value="${escapeHtml(cor)}" oninput="atualizarPreviewCorCardBolao('${idEnc}', this.value)" />
            </div>
            <div><label>Recebedor</label><input id="editBolaoRecebedor_${idEnc}" value="${escapeHtml(b.recebedor_nome || '')}" /></div>
            <div><label>Chave Pix</label><input id="editBolaoPix_${idEnc}" value="${escapeHtml(b.chave_pix || '')}" /></div>
            <div><label>Pasta Drive</label><input id="editBolaoPasta_${idEnc}" value="${escapeHtml(b.pasta_drive || '')}" /></div>
          </div>

          <div class="admin-item-actions">
            <button id="btnSalvarBolao_${idEnc}" type="button" class="btn-primary btn-sm" onclick="salvarEdicaoBolaoAdmin('${idEnc}')">Salvar</button>
            ${!isAtual ? `<button type="button" class="btn-secondary btn-sm" onclick="trocarBolaoAtivo('${idEnc}', true)">Selecionar</button>` : ''}
            ${isSuper && statusUpper === 'ATIVO' ? `<button type="button" class="btn-danger btn-sm" onclick="arquivarBolaoAdmin('${idEnc}')">Arquivar</button>` : ''}
          </div>
          <div id="feedbackBolaoItem_${idEnc}"></div>

          <!-- CONVITE DESTE BOLÃO -->
          <div class="bolao-subbox">
            <div class="bolao-subbox-title">
              <span>🔗 Convite</span>
              <strong id="codigoConvite_${idEnc}" class="admin-code" style="font-size:0.8rem;">${escapeHtml(b.codigo_convite || '—')}</strong>
            </div>
            <div id="linkConvite_${idEnc}" class="admin-code" style="font-size:0.78rem;">${escapeHtml(linkConvite || 'Link indisponível')}</div>
            <div class="admin-item-actions">
              <button type="button" class="btn-primary btn-sm" onclick="copiarLinkConviteBolao('${idEnc}')">📋 Copiar</button>
              <button type="button" class="btn-secondary btn-sm" onclick="compartilharConviteBolaoWhatsApp('${idEnc}')">WhatsApp</button>
              <button type="button" class="btn-warning btn-sm" onclick="regenerarCodigoConviteBolao('${idEnc}')">Novo código</button>
            </div>
            <label class="admin-inline" style="margin-top:10px;">
              <input id="conviteAtivo_${idEnc}" type="checkbox" ${b.convite_ativo ? 'checked' : ''} onchange="alterarStatusConviteBolao('${idEnc}', this.checked)" />
              <span style="color:var(--text); font-size:0.84rem;">Aceitar novos participantes</span>
            </label>
            <div id="feedbackConvite_${idEnc}"></div>
          </div>

          <!-- MEMBROS DESTE BOLÃO -->
          <div class="bolao-subbox">
            <div class="bolao-subbox-title">
              <span>🧑‍🤝‍🧑 Membros <span id="qtdMembros_${idEnc}" class="badge badge-blue">...</span></span>
              <div class="toolbar-inline" style="gap:6px;">
                <button type="button" class="btn-primary icon-action-btn" onclick="abrirModalAdicionarMembro('${idEnc}')">＋ Adicionar</button>
                <button type="button" class="btn-secondary icon-action-btn" onclick="carregarMembrosDoBolao(decodeURIComponent('${idEnc}'), true)" aria-label="Recarregar membros">↻</button>
              </div>
            </div>
            <div id="membrosBolaoLista_${idEnc}"><div class="muted">Carregando membros...</div></div>
            <div id="feedbackMembros_${idEnc}"></div>
          </div>

          <div class="admin-item-meta" style="margin-top:10px;">ID: ${escapeHtml(b.bolao_id)}</div>
        </div>
      </details>
    `;
  }).join('');
}

function atualizarPreviewCorCardBolao(idEnc, novaCor) {
  const cor = normalizarHexCor6(novaCor, '#10b981');
  const detailsEl = document.getElementById('accordionBolao_' + idEnc);
  if (detailsEl) detailsEl.style.setProperty('--card-accent', cor);
}

function aoAlternarAcordeaoBolao(detailsEl, idEnc) {
  if (!detailsEl || !detailsEl.open) return;
  const bolaoId = decodeURIComponent(String(idEnc || ''));
  if (!state.membrosPorBolao[bolaoId]) {
    carregarMembrosDoBolao(bolaoId, false);
  }
}

async function salvarEdicaoBolaoAdmin(idEncoded) {
  const id = decodeURIComponent(String(idEncoded || ''));
  const fbId = 'feedbackBolaoItem_' + idEncoded;
  const btn = document.getElementById('btnSalvarBolao_' + idEncoded);

  try {
    const nome = String(document.getElementById('editBolaoNome_' + idEncoded)?.value || '').trim();
    const tipo = String(document.getElementById('editBolaoTipo_' + idEncoded)?.value || 'FREQUENTE').toUpperCase();
    const valorCotaFixa = tipo === 'COMEMORATIVO'
      ? parseNumeroBR(document.getElementById('editBolaoValorCota_' + idEncoded)?.value)
      : 0;
    const concursoAlvo = tipo === 'COMEMORATIVO'
      ? String(document.getElementById('editBolaoConcursoAlvo_' + idEncoded)?.value || '').replace(/\D/g, '')
      : '';
    const valorJogoBase = tipo === 'FREQUENTE'
      ? parseNumeroBR(document.getElementById('editBolaoValorJogo_' + idEncoded)?.value || '6,00')
      : 0;
    const recebedor = String(document.getElementById('editBolaoRecebedor_' + idEncoded)?.value || '').trim();
    const chavePix = String(document.getElementById('editBolaoPix_' + idEncoded)?.value || '').trim();
    const pastaDrive = String(document.getElementById('editBolaoPasta_' + idEncoded)?.value || '').trim();
    const corTema = normalizarHexCor6(document.getElementById('editBolaoCor_' + idEncoded)?.value, '#10b981');

    if (nome.length < 3) {
      showMsg(fbId, 'Informe um nome válido para o bolão (mínimo 3 caracteres).', 'err');
      return;
    }
    if (tipo === 'COMEMORATIVO' && valorCotaFixa <= 0) {
      showMsg(fbId, 'Informe o Valor da Cota Fixa (R$) para bolões comemorativos (ex: 20,00).', 'err');
      return;
    }
    if (tipo === 'FREQUENTE' && valorJogoBase <= 0) {
      showMsg(fbId, 'Informe o Valor do Jogo de 6 dezenas (R$) para bolões frequentes (ex: 6,00).', 'err');
      return;
    }
    if (!recebedor || !chavePix) {
      showMsg(fbId, 'Informe o Recebedor e a Chave Pix antes de salvar.', 'err');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Salvando...';
    }
    showMsg(fbId, '⏳ Salvando alterações do bolão...', 'warn');

    const res = await apiPost({
      action: 'atualizarBolao',
      bolao_id: id,
      nome,
      tipo,
      valor_cota_fixa: valorCotaFixa,
      concurso_alvo: concursoAlvo,
      valor_jogo_base: valorJogoBase,
      cor_tema: corTema,
      recebedor_nome: recebedor,
      chave_pix: chavePix,
      pasta_drive: pastaDrive
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Erro ao salvar.');
    }

    const gasSuportaCotaFixa = res.valor_cota_fixa !== undefined;

    if (id === state.bolaoId) {
      localStorage.removeItem('bolao_ameba_pix_override');
      state.configPix.NOME_RECEBEDOR = recebedor;
      state.configPix.CHAVE_PIX = chavePix;
      aplicarConfigPixNaInterface();
      // Passa pularPainelAdmin: true para não disparar carregarBoloesAdmin() duas vezes em paralelo
      await carregarDashboard({ pularPainelAdmin: true, forcarNova: true });
    } else {
      await atualizarListaBoloesUsuario();
    }

    await carregarBoloesAdmin(id);

    const acc = document.getElementById('accordionBolao_' + idEncoded);
    if (acc) acc.open = true;

    if (tipo === 'COMEMORATIVO' && !gasSuportaCotaFixa) {
      showMsg(
        fbId,
        '⚠️ Os dados básicos foram salvos, mas o <strong>Google Apps Script ainda está na versão antiga</strong> e ignorou o Valor da Cota Fixa. Cole o <code>bolao_gas_v16.js</code> no GAS e publique em <strong>Implantar → Gerenciar implantações → Editar → Nova versão → Implantar</strong>.',
        'err'
      );
      return;
    }

    const extraConc = (tipo === 'COMEMORATIVO' && concursoAlvo)
      ? ` Concurso único: <strong>${escapeHtml(concursoAlvo)}</strong>.`
      : '';
    const extraCota = (tipo === 'COMEMORATIVO' && valorCotaFixa > 0)
      ? ` Cota fixa definida em <strong>${formatBRL(valorCotaFixa)}</strong>.${extraConc}`
      : (tipo === 'FREQUENTE' && valorJogoBase > 0
          ? ` Valor do jogo (6 dez.) definido em <strong>${formatBRL(valorJogoBase)}</strong>.`
          : '');
    showMsg(fbId, `✅ ${escapeHtml(res.message || 'Bolão atualizado.')}${extraCota}`, 'ok');
  } catch (err) {
    showMsg(fbId, `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    const btnAtual = document.getElementById('btnSalvarBolao_' + idEncoded);
    if (btnAtual) {
      btnAtual.disabled = false;
      btnAtual.textContent = 'Salvar';
    }
  }
}

async function arquivarBolaoAdmin(idEncoded) {
  const id = decodeURIComponent(String(idEncoded || ''));
  if (!confirm('Arquivar este bolão? O convite será pausado.')) return;
  try {
    const res = await apiPost({ action: 'arquivarBolao', bolao_id: id });
    if (!res.success) throw new Error(res.message || 'Erro ao arquivar.');
    showMsg('feedbackEditarBolaoAdmin', res.message || 'Bolão arquivado.', 'ok');
    await atualizarListaBoloesUsuario();
    if (id === state.bolaoId) {
      const proximo = state.boloes.find(b => String(b.status_membro).toUpperCase() === 'APROVADO' && b.bolao_id !== id);
      if (proximo) {
        await trocarBolaoAtivo(encodeURIComponent(proximo.bolao_id), true);
        return;
      }
    }
    await carregarBoloesAdmin();
  } catch (err) {
    showMsg('feedbackEditarBolaoAdmin', err.message || String(err), 'err');
  }
}

// --- CONVITES POR BOLÃO ---
function obterBolaoAdminPorEncoded(idEnc) {
  const id = decodeURIComponent(String(idEnc || ''));
  return (state.boloesAdmin || []).find(b => String(b.bolao_id) === id) || null;
}

async function copiarLinkConviteBolao(idEnc) {
  const b = obterBolaoAdminPorEncoded(idEnc);
  const link = montarLinkConvitePorCodigo(b && b.codigo_convite);
  if (!link) return showMsg('feedbackConvite_' + idEnc, 'Código indisponível.', 'err');
  try {
    await navigator.clipboard.writeText(link);
    showMsg('feedbackConvite_' + idEnc, 'Link copiado.', 'ok');
  } catch (_) {
    window.prompt('Copie o link:', link);
  }
}

function compartilharConviteBolaoWhatsApp(idEnc) {
  const b = obterBolaoAdminPorEncoded(idEnc);
  const link = montarLinkConvitePorCodigo(b && b.codigo_convite);
  if (!link) return showMsg('feedbackConvite_' + idEnc, 'Código indisponível.', 'err');
  const texto = `Convite para ${(b && b.nome) || 'o bolão'}: ${link}`;
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
}

async function atualizarConvitePorBolao(idEnc, payload, mensagemOk) {
  const bolaoId = decodeURIComponent(String(idEnc || ''));
  try {
    const res = await apiPost({ action: 'atualizarConviteBolao', bolao_id: bolaoId, ...payload });
    if (!res.success) throw new Error(res.message || 'Erro ao atualizar convite.');

    const b = obterBolaoAdminPorEncoded(idEnc);
    if (b && res.bolao) {
      b.codigo_convite = res.bolao.codigo_convite;
      b.convite_ativo = Boolean(res.bolao.convite_ativo);
    }
    const codEl = document.getElementById('codigoConvite_' + idEnc);
    const linkEl = document.getElementById('linkConvite_' + idEnc);
    const chkEl = document.getElementById('conviteAtivo_' + idEnc);
    if (codEl && b) codEl.textContent = b.codigo_convite || '—';
    if (linkEl && b) linkEl.textContent = montarLinkConvitePorCodigo(b.codigo_convite) || 'Indisponível';
    if (chkEl && b) chkEl.checked = Boolean(b.convite_ativo);

    showMsg('feedbackConvite_' + idEnc, mensagemOk || res.message || 'Atualizado.', 'ok');
  } catch (err) {
    showMsg('feedbackConvite_' + idEnc, err.message || String(err), 'err');
  }
}

async function alterarStatusConviteBolao(idEnc, ativo) {
  await atualizarConvitePorBolao(idEnc, { convite_ativo: Boolean(ativo) }, ativo ? 'Convite ativo.' : 'Convite pausado.');
}

async function regenerarCodigoConviteBolao(idEnc) {
  if (!confirm('Gerar um novo código? O link antigo deixará de funcionar.')) return;
  await atualizarConvitePorBolao(idEnc, { regenerar_codigo: true }, 'Novo código gerado.');
}

// --- MEMBROS DENTRO DE CADA BOLÃO ---
async function carregarMembrosDoBolao(bolaoId, forcar) {
  const id = String(bolaoId || '').trim();
  if (!id) return;
  const idEnc = encodeURIComponent(id);
  const listaEl = document.getElementById('membrosBolaoLista_' + idEnc);
  if (!forcar && state.membrosPorBolao[id] && listaEl) {
    renderMembrosDoBolao(id, state.membrosPorBolao[id]);
    return;
  }
  if (listaEl) listaEl.innerHTML = '<div class="muted">Carregando...</div>';
  try {
    const res = await apiPost({ action: 'listarMembrosBolao', bolao_id: id });
    if (!res.success) throw new Error(res.message || 'Erro ao listar membros.');
    state.membrosPorBolao[id] = res.membros || [];
    renderMembrosDoBolao(id, state.membrosPorBolao[id]);
  } catch (err) {
    if (listaEl) listaEl.innerHTML = `<div class="alert alert-err">${escapeHtml(err.message || err)}</div>`;
  }
}

function renderMembrosDoBolao(bolaoId, lista) {
  const idEnc = encodeURIComponent(String(bolaoId || ''));
  const alvo = document.getElementById('membrosBolaoLista_' + idEnc);
  const qtdBadge = document.getElementById('qtdMembros_' + idEnc);
  if (qtdBadge) qtdBadge.textContent = String(lista.length);
  if (!alvo) return;

  if (!lista.length) {
    alvo.innerHTML = '<div class="muted">Nenhum membro vinculado a este bolão.</div>';
    return;
  }

  alvo.innerHTML = lista.map(m => {
    const uidEnc = encodeURIComponent(String(m.id_usuario || ''));
    const status = String(m.status_membro || '').toUpperCase();
    const aprovado = status === 'APROVADO';
    const papel = String(m.papel || 'participante').toLowerCase();
    const podeEditar = aprovado && status !== 'REMOVIDO';
    const bolaoAdminObj = (state.boloesAdmin || []).find(b => String(b.bolao_id) === String(bolaoId)) || null;
    const ehComemBolao = bolaoAdminObj && String(bolaoAdminObj.tipo || '').toUpperCase() === 'COMEMORATIVO' && parseNumeroBR(bolaoAdminObj.valor_cota_fixa) > 0;
    const valCotaBolao = ehComemBolao ? parseNumeroBR(bolaoAdminObj.valor_cota_fixa) : 0;

    const cotaNum = obterCotaPadraoUsuario_(m);
    const cotaStr = String(cotaNum);
    const opcoesCota = ['0', '0.5', '1', '1.5', '2', '2.5', '3', '4', '5', '6', '7', '8', '9', '10'];
    if (!opcoesCota.includes(cotaStr)) opcoesCota.push(cotaStr);
    const infoValorFixo = ehComemBolao ? ` (${formatBRL(cotaNum * valCotaBolao)})` : '';

    return `
      <div class="member-mini-item">
        <div class="admin-item-top">
          <div>
            <strong>${escapeHtml(m.nome || 'Participante')}</strong>
            <div class="admin-item-meta">${escapeHtml(m.telefone || '—')} • Cota: <strong>${cotaStr.replace('.', ',')}${escapeHtml(infoValorFixo)}</strong></div>
          </div>
          <span class="badge ${aprovado ? 'badge-green' : (status === 'PENDENTE' ? 'badge-amber' : 'badge-red')}">${escapeHtml(status)}</span>
        </div>
        ${podeEditar ? `
          <div class="toolbar-inline" style="margin-top:8px;">
            <select style="flex:1; min-width:118px; padding:7px 9px; font-size:0.82rem;" aria-label="Cota padrão de ${escapeHtml(m.nome)}" onchange="alterarCotaMembroNoBolao('${idEnc}','${uidEnc}',this.value)">
              ${opcoesCota.map(op => {
                const opNum = parseFloat(op);
                const valOp = ehComemBolao && !isNaN(opNum) ? ` (${formatBRL(opNum * valCotaBolao)})` : '';
                const lbl = op === '0' ? 'Cota: 0' : (op === '0.5' ? `Cota: 0,5${valOp}` : `Cota: ${op.replace('.', ',')}${valOp}`);
                return `<option value="${op}" ${cotaStr === op ? 'selected' : ''}>${lbl}</option>`;
              }).join('')}
            </select>
            <select style="flex:1; min-width:124px; padding:7px 9px; font-size:0.82rem;" aria-label="Papel de ${escapeHtml(m.nome)}" onchange="alterarPapelMembroNoBolao('${idEnc}','${uidEnc}',this.value)">
              <option value="participante" ${papel === 'participante' ? 'selected' : ''}>Participante</option>
              <option value="admin_bolao" ${papel === 'admin_bolao' ? 'selected' : ''}>Administrador</option>
            </select>
            <button type="button" class="btn-danger btn-sm" onclick="removerMembroNoBolao('${idEnc}','${uidEnc}')">Remover</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

async function alterarCotaMembroNoBolao(bolaoIdEnc, uidEnc, cotaPadrao) {
  await executarGerenciamentoMembroNoBolao(bolaoIdEnc, uidEnc, 'cota', undefined, parseFloat(cotaPadrao));
}

async function alterarPapelMembroNoBolao(bolaoIdEnc, uidEnc, papel) {
  await executarGerenciamentoMembroNoBolao(bolaoIdEnc, uidEnc, 'papel', papel);
}

async function removerMembroNoBolao(bolaoIdEnc, uidEnc) {
  if (!confirm('Remover esta pessoa deste bolão?')) return;
  await executarGerenciamentoMembroNoBolao(bolaoIdEnc, uidEnc, 'remover');
}

async function executarGerenciamentoMembroNoBolao(bolaoIdEnc, uidEnc, acao, papel, cotaPadrao) {
  const bolaoId = decodeURIComponent(String(bolaoIdEnc || ''));
  try {
    const req = {
      action: 'gerenciarMembroBolao',
      bolao_id: bolaoId,
      id_usuario_alvo: decodeURIComponent(String(uidEnc || '')),
      acao
    };
    if (papel !== undefined) req.papel = papel;
    if (cotaPadrao !== undefined && !isNaN(cotaPadrao)) req.cota_padrao = cotaPadrao;

    const res = await apiPost(req);
    if (!res.success) throw new Error(res.message || 'Erro ao atualizar membro.');
    showMsg('feedbackMembros_' + bolaoIdEnc, res.message || 'Membro atualizado.', 'ok');
    await carregarMembrosDoBolao(bolaoId, true);
    if (bolaoId === state.bolaoId) await carregarDashboard();
  } catch (err) {
    showMsg('feedbackMembros_' + bolaoIdEnc, err.message || String(err), 'err');
    await carregarMembrosDoBolao(bolaoId, true);
  }
}

// =========================================================================
// MODAIS DE EDIÇÃO ADMIN — CONCURSOS, JOGOS (MULTI-SELEÇÃO 01-60) E PAGAMENTOS
// =========================================================================
function obterRodadasDoGrupoEdicao_(idOuIds) {
  const idsInformados = String(idOuIds || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (idsInformados.length === 0) return [];

  const todas = Array.isArray(state.rodadas) ? state.rodadas : [];
  const encontradas = todas.filter(r => idsInformados.includes(String(r.id_rodada)));
  if (encontradas.length === 0) return [];

  // Garante que se existir qualquer outra rodada com o mesmo intervalo de concursos,
  // ela também entre no grupo para que a edição de cota valha para TODOS os jogos da rodada.
  const chaves = new Set(
    encontradas.map(r => (typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + String(r.id_rodada || ''))))
  );

  const grupoCompleto = todas.filter(r => {
    const id = String(r.id_rodada);
    if (idsInformados.includes(id)) return true;
    const ch = typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + id);
    return chaves.has(ch);
  });

  return grupoCompleto.length > 0 ? grupoCompleto : encontradas;
}

function abrirModalEditarRodada(idOuIds) {
  if (!usuarioEhAdminNoBolao()) return;
  const grupo = obterRodadasDoGrupoEdicao_(idOuIds);
  if (grupo.length === 0) return;

  const principal = grupo[0];
  const idsGrupo = grupo.map(r => String(r.id_rodada));
  const idsSet = new Set(idsGrupo);

  const concursos = obterConcursosDaRodadaLocal(principal);
  const concIniEdit = concursos[0] || principal.concurso || '';
  const concFimEdit = concursos.length ? concursos[concursos.length - 1] : (principal.concurso_fim || concIniEdit);

  const valorTotalGrupo = Number(
    grupo.reduce((acc, r) => acc + parseNumeroBR(r.valor_total), 0).toFixed(2)
  );
  const dataBilheteGrupo = (grupo.find(r => String(r.data_bilhete || '').trim()) || principal).data_bilhete || '';

  const jogosCombinados = [];
  grupo.forEach(r => {
    if (Array.isArray(r.jogos)) {
      r.jogos.forEach(j => jogosCombinados.push(j));
    }
  });

  document.getElementById('editRodadaId').value = principal.id_rodada;
  const idsGrupoEl = document.getElementById('editRodadaIdsGrupo');
  if (idsGrupoEl) idsGrupoEl.value = idsGrupo.join(',');

  document.getElementById('editRodadaConcurso').value = concIniEdit;
  document.getElementById('editRodadaConcursoFim').value = concFimEdit;
  document.getElementById('editRodadaDescricao').value = typeof formatarDescricaoRodadaConcursos_ === 'function'
    ? formatarDescricaoRodadaConcursos_(concIniEdit, concFimEdit, principal.descricao || '')
    : (principal.descricao || '');
  document.getElementById('editRodadaDataBilhete').value = typeof dataBRParaISO_ === 'function'
    ? dataBRParaISO_(dataBilheteGrupo)
    : dataBilheteGrupo;
  document.getElementById('editRodadaValorTotal').value = valorTotalGrupo.toFixed(2).replace('.', ',');
  document.getElementById('editRodadaStatus').value = String(principal.status || 'ABERTA').toUpperCase();
  document.getElementById('editRodadaFeedback').innerHTML = '';

  importarJogosNoBuilder('editar', jogosCombinados, true);

  const partsDoGrupo = (state.participacoes || []).filter(p => idsSet.has(String(p.id_rodada)));
  const mapaCotas = {};
  // Preenche primeiro com todas as participações do grupo e prioriza a cota da rodada principal
  partsDoGrupo.forEach(p => {
    const uid = String(p.id_usuario);
    if (mapaCotas[uid] === undefined || String(p.id_rodada) === String(principal.id_rodada)) {
      mapaCotas[uid] = String(p.fracao_cota);
    }
  });

  const usuariosCombinados = [...state.usuarios];
  const idsPresentes = new Set(usuariosCombinados.map(u => String(u.id_usuario)));
  partsDoGrupo.forEach(p => {
    const uid = String(p.id_usuario);
    if (!idsPresentes.has(uid)) {
      idsPresentes.add(uid);
      usuariosCombinados.push({ id_usuario: uid, nome: p.nome_usuario || uid });
    }
  });

  const listaEl = document.getElementById('editRodadaParticipantesList');
  listaEl.innerHTML = usuariosCombinados.map(u => {
    const valAtual = mapaCotas[String(u.id_usuario)] || '0';
    const opcoes = ['0', '0.5', '1', '1.5', '2', '2.5', '3'];
    if (!opcoes.includes(valAtual)) opcoes.push(valAtual);
    return `
      <div class="cota-row">
        <div><strong>${escapeHtml(u.nome)}</strong></div>
        <select class="select-cota-edit" data-uid="${escapeHtml(u.id_usuario)}" data-nome="${escapeHtml(u.nome)}" onchange="recalcularPreviewEdicaoRodada()">
          ${opcoes.map(op => `<option value="${op}" ${valAtual === op ? 'selected' : ''}>${op.replace('.', ',')}</option>`).join('')}
        </select>
      </div>
    `;
  }).join('');

  recalcularPreviewEdicaoRodada();
  document.getElementById('editRodadaModal').classList.remove('hidden');
}

function fecharModalEditarRodada() {
  fecharSeletorDezena();
  const modal = document.getElementById('editRodadaModal');
  if (modal) modal.classList.add('hidden');
}

function atualizarDescricaoEdicaoRodada() {
  const ini = document.getElementById('editRodadaConcurso')?.value || '';
  const fim = document.getElementById('editRodadaConcursoFim')?.value || '';
  const descEl = document.getElementById('editRodadaDescricao');
  if (!descEl) return;
  descEl.value = typeof formatarDescricaoRodadaConcursos_ === 'function'
    ? formatarDescricaoRodadaConcursos_(ini, fim)
    : (ini ? `${ini} a ${fim || ini}` : '');
}

function atualizarPreviewJogosEdicao() {
  sincronizarJogosBuilderParaTexto('editar');
}

function recalcularPreviewEdicaoRodada() {
  const selects = [...document.querySelectorAll('.select-cota-edit')];
  const valorTotal = parseNumeroBR(document.getElementById('editRodadaValorTotal')?.value);
  const totalCotas = selects.reduce((acc, s) => acc + parseFloat(s.value || 0), 0);
  const ehInteiro = totalCotas > 0 && (Math.round(totalCotas * 100) % 100 === 0);

  const totalEl = document.getElementById('editPrevTotalCotas');
  const statusEl = document.getElementById('editPrevStatusCotas');
  const btn = document.getElementById('btnSalvarEdicaoRodada');
  if (!totalEl || !statusEl || !btn) return;

  totalEl.textContent = totalCotas.toString().replace('.', ',');

  if (totalCotas === 0) {
    statusEl.className = 'badge badge-red';
    statusEl.textContent = 'Selecione';
    btn.disabled = true;
  } else if (!ehInteiro) {
    statusEl.className = 'badge badge-amber';
    statusEl.textContent = 'Meia sem par';
    btn.disabled = true;
  } else {
    statusEl.className = 'badge badge-green';
    statusEl.textContent = 'OK ✓';
    btn.disabled = valorTotal <= 0;
  }

  const valorCota = ehInteiro && valorTotal > 0 ? valorTotal / totalCotas : 0;
  document.getElementById('editPrevValorInteira').textContent = formatBRL(valorCota);
  document.getElementById('editPrevValorMeia').textContent = formatBRL(valorCota / 2);
}

async function salvarEdicaoRodada() {
  const idRodada = document.getElementById('editRodadaId').value;
  const idsGrupoRaw = document.getElementById('editRodadaIdsGrupo')?.value || idRodada;
  const idsGrupo = String(idsGrupoRaw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const concIniRaw = document.getElementById('editRodadaConcurso').value.trim();
  const concFimRaw = document.getElementById('editRodadaConcursoFim').value.trim();
  const descricaoInput = document.getElementById('editRodadaDescricao').value.trim();
  const descricao = typeof formatarDescricaoRodadaConcursos_ === 'function'
    ? formatarDescricaoRodadaConcursos_(concIniRaw, concFimRaw, descricaoInput)
    : descricaoInput;
  const dataBilheteRaw = document.getElementById('editRodadaDataBilhete').value.trim();
  const dataBilhete = typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataBilheteRaw) : dataBilheteRaw;
  const valorTotal = parseNumeroBR(document.getElementById('editRodadaValorTotal').value);
  const status = document.getElementById('editRodadaStatus').value;

  const { jogosValidos, erros } = extrairJogosDoBuilder('editar');
  if (erros.length > 0) {
    showMsg('editRodadaFeedback', 'Corrija os jogos: ' + erros.join(' | '), 'err');
    return;
  }

  const iniNum = parseInt(concIniRaw.replace(/\D/g, ''), 10);
  const fimNum = parseInt((concFimRaw || concIniRaw).replace(/\D/g, ''), 10);
  const concursos = [];
  if (!isNaN(iniNum) && iniNum > 0) {
    if (!isNaN(fimNum) && fimNum < iniNum) {
      showMsg('editRodadaFeedback', 'Concurso final menor que o inicial.', 'err');
      return;
    }
    const fimFinal = !isNaN(fimNum) ? fimNum : iniNum;
    if ((fimFinal - iniNum + 1) > 50) {
      showMsg('editRodadaFeedback', 'Intervalo de concursos muito grande (máximo 50).', 'err');
      return;
    }
    for (let c = iniNum; c <= fimFinal; c++) concursos.push(String(c));
  }

  const participantes = [...document.querySelectorAll('.select-cota-edit')]
    .map(s => ({ id_usuario: s.dataset.uid, nome_usuario: s.dataset.nome, fracao_cota: parseFloat(s.value) }))
    .filter(p => p.fracao_cota > 0);

  const btn = document.getElementById('btnSalvarEdicaoRodada');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  try {
    const res = await apiPost({
      action: 'editarRodada',
      id_rodada: idRodada,
      ids_grupo: idsGrupo,
      descricao,
      valorTotal,
      status,
      concurso: concursos[0] || '',
      concurso_inicio: concursos[0] || '',
      concurso_fim: concursos.length ? concursos[concursos.length - 1] : '',
      concursos,
      data_bilhete: dataBilhete,
      jogos: jogosValidos,
      participantes
    });
    if (!res.success) throw new Error(res.message || 'Erro ao salvar rodada.');
    fecharModalEditarRodada();
    await carregarDashboard();
    atualizarModalPagamentosRodadaSeAberto();
  } catch (err) {
    showMsg('editRodadaFeedback', err.message || String(err), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar';
  }
}

async function excluirRodadaAdmin(idOuIds) {
  const idsGrupo = String(idOuIds || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (idsGrupo.length === 0) return;

  if (!confirm('Excluir esta rodada, todos os seus jogos e participações vinculadas? Esta ação não pode ser desfeita.')) return;
  try {
    const res = await apiPost({
      action: 'excluirRodada',
      id_rodada: idsGrupo[0],
      ids_grupo: idsGrupo
    });
    if (!res.success) throw new Error(res.message || 'Erro ao excluir rodada.');
    fecharModalEditarRodada();
    fecharModalPagamentosRodada();
    await carregarDashboard();
  } catch (err) {
    alert(err.message || String(err));
  }
}

function abrirModalEditarPagamento(idParticipacao) {
  if (!usuarioEhAdminNoBolao()) return;
  const p = state.participacoes.find(item => String(item.id_participacao) === String(idParticipacao));
  if (!p) return;
  const r = state.rodadas.find(item => String(item.id_rodada) === String(p.id_rodada));

  document.getElementById('editPagId').value = p.id_participacao;
  document.getElementById('editPagResumo').innerHTML =
    `<strong>${escapeHtml(p.nome_usuario)}</strong> • ${escapeHtml(r ? r.descricao : p.id_rodada)}`;
  document.getElementById('editPagFracao').value = Number(p.fracao_cota || 0);
  document.getElementById('editPagDevido').value = Number(p.valor_devido || 0).toFixed(2);
  document.getElementById('editPagPago').value = Number(p.valor_pago || 0).toFixed(2);
  document.getElementById('editPagStatus').value = 'AUTO';
  document.getElementById('editPagData').value = fmtDataAdmin_(p.data_pagamento, '');
  document.getElementById('editPagEstornarDocs').checked = false;
  document.getElementById('editPagFeedback').innerHTML = '';

  document.getElementById('editPagamentoModal').classList.remove('hidden');
}

function fecharModalEditarPagamento() {
  const modal = document.getElementById('editPagamentoModal');
  if (modal) modal.classList.add('hidden');
}

async function salvarEdicaoPagamento() {
  const idPart = document.getElementById('editPagId').value;
  const btn = document.getElementById('btnSalvarEdicaoPag');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  try {
    const res = await apiPost({
      action: 'editarParticipacao',
      id_participacao: idPart,
      fracao_cota: parseNumeroBR(document.getElementById('editPagFracao').value),
      valor_devido: parseNumeroBR(document.getElementById('editPagDevido').value),
      valor_pago: parseNumeroBR(document.getElementById('editPagPago').value),
      status: document.getElementById('editPagStatus').value,
      data_pagamento: fmtDataAdmin_(document.getElementById('editPagData').value.trim(), ''),
      estornar_comprovantes: document.getElementById('editPagEstornarDocs').checked
    });
    if (!res.success) throw new Error(res.message || 'Erro ao salvar pagamento.');
    fecharModalEditarPagamento();
    await carregarDashboard();
    atualizarModalPagamentosRodadaSeAberto();
  } catch (err) {
    showMsg('editPagFeedback', err.message || String(err), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar';
  }
}

// =========================================================================
// MODAL ADICIONAR MEMBRO AO BOLÃO (USUÁRIO EXISTENTE OU NOVO CADASTRO)
// =========================================================================
let modoAdicionarMembroAtual = 'existente';

async function abrirModalAdicionarMembro(bolaoIdEnc) {
  if (!usuarioEhAdminNoBolao()) return;
  const bolaoId = decodeURIComponent(String(bolaoIdEnc || state.bolaoId || '')).trim();
  if (!bolaoId) return;

  const bolaoObj = (state.boloesAdmin || []).find(b => String(b.bolao_id) === bolaoId) || obterBolaoAtivoLocal();
  document.getElementById('addMembroBolaoId').value = bolaoId;
  const nomeEl = document.getElementById('addMembroBolaoNome');
  if (nomeEl) nomeEl.textContent = bolaoObj ? `Bolão: ${bolaoObj.nome}` : bolaoId;

  document.getElementById('addMembroNome').value = '';
  document.getElementById('addMembroTelefone').value = '';
  document.getElementById('addMembroSenha').value = '';
  document.getElementById('addMembroNomeComprovante').value = '';
  document.getElementById('addMembroPapel').value = 'participante';
  const cotaAddEl = document.getElementById('addMembroCota');
  if (cotaAddEl) cotaAddEl.value = '1';
  document.getElementById('feedbackAddMembroModal').innerHTML = '';

  const sel = document.getElementById('addMembroUsuarioSelect');
  const hint = document.getElementById('addMembroExistenteHint');
  if (sel) sel.innerHTML = '<option value="">Carregando usuários...</option>';
  if (hint) hint.textContent = '';

  trocarModoAdicionarMembro('existente');
  document.getElementById('adicionarMembroModal')?.classList.remove('hidden');

  try {
    const res = await apiPost({ action: 'listarUsuariosDisponiveisBolao', bolao_id: bolaoId });
    if (res && res.success && Array.isArray(res.usuarios)) {
      if (res.usuarios.length === 0) {
        if (sel) sel.innerHTML = '<option value="">Todos os usuários já estão neste bolão</option>';
        if (hint) hint.innerHTML = 'Nenhuma conta pendente de vínculo. Use a aba <strong>Novo Cadastro</strong> acima para criar uma pessoa nova.';
        trocarModoAdicionarMembro('novo');
      } else {
        if (sel) {
          sel.innerHTML = '<option value="">-- Escolha uma pessoa --</option>' +
            res.usuarios.map(u => {
              const statusTag = u.status_anterior ? ` [${u.status_anterior}]` : '';
              return `<option value="${escapeHtml(u.id_usuario)}">${escapeHtml(u.nome)} (${escapeHtml(u.telefone || u.id_usuario)})${escapeHtml(statusTag)}</option>`;
            }).join('');
        }
        if (hint) hint.textContent = `${res.usuarios.length} usuário(s) já cadastrado(s) disponível(is) para vincular imediatamente.`;
      }
    } else {
      throw new Error((res && res.message) || 'Não foi possível listar usuários cadastrados.');
    }
  } catch (err) {
    if (sel) sel.innerHTML = '<option value="">Indisponível (use Novo Cadastro)</option>';
    if (hint) hint.innerHTML = `<span style="color:#fbbf24;">${escapeHtml(err.message || err)}</span>`;
  }
}

function trocarModoAdicionarMembro(modo) {
  modoAdicionarMembroAtual = modo === 'novo' ? 'novo' : 'existente';
  const ehNovo = modoAdicionarMembroAtual === 'novo';

  document.getElementById('btnModoMembroExistente')?.classList.toggle('active', !ehNovo);
  document.getElementById('btnModoMembroNovo')?.classList.toggle('active', ehNovo);
  document.getElementById('blocoAddMembroExistente')?.classList.toggle('hidden', ehNovo);
  document.getElementById('blocoAddMembroNovo')?.classList.toggle('hidden', !ehNovo);
  const fb = document.getElementById('feedbackAddMembroModal');
  if (fb) fb.innerHTML = '';
}

function fecharModalAdicionarMembro() {
  document.getElementById('adicionarMembroModal')?.classList.add('hidden');
}

async function confirmarAdicionarMembroBolao() {
  const bolaoId = document.getElementById('addMembroBolaoId')?.value.trim() || state.bolaoId;
  const papel = document.getElementById('addMembroPapel')?.value || 'participante';
  const cotaVal = parseFloat(document.getElementById('addMembroCota')?.value);
  const cota_padrao = !isNaN(cotaVal) && cotaVal >= 0 ? cotaVal : 1;
  const payload = {
    action: 'adicionarMembroBolao',
    bolao_id: bolaoId,
    papel,
    cota_padrao
  };

  if (modoAdicionarMembroAtual === 'existente') {
    const idUsuarioAlvo = document.getElementById('addMembroUsuarioSelect')?.value.trim() || '';
    if (!idUsuarioAlvo) {
      showMsg('feedbackAddMembroModal', 'Selecione um usuário da lista ou mude para "Novo Cadastro".', 'err');
      return;
    }
    payload.id_usuario_alvo = idUsuarioAlvo;
  } else {
    const nome = document.getElementById('addMembroNome')?.value.trim() || '';
    const telefone = document.getElementById('addMembroTelefone')?.value.trim() || '';
    const senha = document.getElementById('addMembroSenha')?.value.trim() || '';
    const nomeComprovante = document.getElementById('addMembroNomeComprovante')?.value.trim() || '';

    if (nome.length < 2) {
      showMsg('feedbackAddMembroModal', 'Informe o nome completo do novo membro.', 'err');
      return;
    }
    if (telefone.replace(/\D/g, '').length < 10) {
      showMsg('feedbackAddMembroModal', 'Informe um telefone válido com DDD (10 ou 11 dígitos).', 'err');
      return;
    }
    if (senha.length < 4) {
      showMsg('feedbackAddMembroModal', 'Informe uma senha inicial com pelo menos 4 caracteres.', 'err');
      return;
    }
    payload.nome = nome;
    payload.telefone = telefone;
    payload.senha = senha;
    payload.nome_comprovante = nomeComprovante;
  }

  const btn = document.getElementById('btnConfirmarAddMembro');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Adicionando...';
  }

  try {
    const res = await apiPost(payload);
    if (!res.success) throw new Error(res.message || 'Erro ao adicionar membro.');

    const idEnc = encodeURIComponent(bolaoId);
    fecharModalAdicionarMembro();
    showMsg('feedbackMembros_' + idEnc, `✅ ${escapeHtml(res.message || 'Membro adicionado com sucesso!')}`, 'ok');
    await carregarMembrosDoBolao(bolaoId, true);
    if (bolaoId === state.bolaoId) {
      await carregarDashboard();
    }
  } catch (err) {
    showMsg('feedbackAddMembroModal', err.message || String(err), 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Adicionar ao Bolão';
    }
  }
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    fecharModalAdicionarMembro();
  }
});


// =========================================================================
// MODAL DE PAGAMENTOS DA RODADA (ADMIN)
// =========================================================================
let rodadaPagamentosAbertaId = '';

function abrirModalPagamentosRodada(idOuIds) {
  if (!usuarioEhAdminNoBolao()) return;
  const ids = String(idOuIds || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (ids.length === 0) return;

  const rodadasAlvo = (state.rodadas || []).filter(item => ids.includes(String(item.id_rodada)));
  if (rodadasAlvo.length === 0) return;

  rodadaPagamentosAbertaId = ids.join(',');
  renderConteudoModalPagamentosRodada_(rodadasAlvo);
  document.getElementById('pagamentosRodadaModal')?.classList.remove('hidden');
}

function renderConteudoModalPagamentosRodada_(rodadasAlvo) {
  const lista = Array.isArray(rodadasAlvo) ? rodadasAlvo : [rodadasAlvo];
  const titleEl = document.getElementById('pagRodadaModalTitle');
  const subEl = document.getElementById('pagRodadaModalSub');
  const bodyEl = document.getElementById('pagRodadaModalBody');
  if (!bodyEl || lista.length === 0) return;

  const principal = lista[0];
  const titulo = typeof obterTituloPadraoRodada_ === 'function'
    ? obterTituloPadraoRodada_(principal)
    : (principal.descricao || principal.id_rodada);
  const totalGasto = Number(lista.reduce((acc, r) => acc + parseNumeroBR(r.valor_total), 0).toFixed(2));

  if (titleEl) titleEl.textContent = `💳 Pagamentos — ${titulo}`;
  if (subEl) {
    subEl.textContent = lista.length > 1
      ? `Total acumulado: ${formatBRL(totalGasto)} (${lista.length} lançamentos agrupados)`
      : `Total: ${formatBRL(totalGasto)} • ${principal.total_cotas} cota(s) (${formatBRL(principal.valor_cota)} por cota)`;
  }

  const idsSet = new Set(lista.map(r => String(r.id_rodada)));
  const parts = (state.participacoes || []).filter(p => idsSet.has(String(p.id_rodada)));
  if (parts.length === 0) {
    bodyEl.innerHTML = '<div class="muted">Nenhuma participação registrada nesta rodada.</div>';
    return;
  }

  const linhas = parts.map(p => {
    const devido = parseNumeroBR(p.valor_devido);
    const pago = parseNumeroBR(p.valor_pago);
    const saldo = Math.max(0, Number((devido - pago).toFixed(2)));
    const badge = saldo <= 0
      ? `<span class="badge badge-green">PAGO</span>`
      : `<span class="badge badge-red">FALTA ${formatBRL(saldo)}</span>`;

    const links = Array.isArray(p.links_comprovantes) ? p.links_comprovantes : [];
    const celulaComp = links.length > 0
      ? links.map(url => `<a href="${url}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`).join('')
      : `<span class="muted">-</span>`;

    return `
      <tr>
        <td><strong>${escapeHtml(p.nome_usuario)}</strong></td>
        <td>${String(p.fracao_cota).replace('.', ',')}</td>
        <td>${formatBRL(devido)}</td>
        <td>${badge}</td>
        <td>${celulaComp}</td>
        <td>
          <div class="toolbar-inline" style="gap:4px;">
            ${saldo > 0 ? `<button type="button" class="btn-warning icon-action-btn" onclick="baixaManualAdmin('${escapeHtml(p.id_participacao)}','${escapeHtml(p.id_usuario)}',${saldo})">Baixa</button>` : ''}
            <button type="button" class="btn-secondary icon-action-btn" title="Editar pagamento" onclick="abrirModalEditarPagamento('${escapeHtml(p.id_participacao)}')">✏️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Membro</th><th>Cota</th><th>Devido</th><th>Status</th><th>Doc</th><th></th></tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>
  `;
}

function atualizarModalPagamentosRodadaSeAberto() {
  const modal = document.getElementById('pagamentosRodadaModal');
  if (!modal || modal.classList.contains('hidden') || !rodadaPagamentosAbertaId) return;
  const ids = rodadaPagamentosAbertaId.split(',').map(s => s.trim()).filter(Boolean);
  const rodadasAlvo = (state.rodadas || []).filter(item => ids.includes(String(item.id_rodada)));
  if (rodadasAlvo.length > 0) renderConteudoModalPagamentosRodada_(rodadasAlvo);
  else fecharModalPagamentosRodada();
}

function fecharModalPagamentosRodada() {
  rodadaPagamentosAbertaId = '';
  document.getElementById('pagamentosRodadaModal')?.classList.add('hidden');
}

// =========================================================================
// MODAL DE EDIÇÃO / CADASTRO DE RESULTADO RETROATIVO DE CONCURSO (ADMIN)
// =========================================================================
function abrirModalEditarResultado(concursoPrefill) {
  if (!usuarioEhAdminNoBolao()) return;

  const manualInput = String(document.getElementById('inputConcursoManual')?.value || '').trim();
  let concAlvo = String(concursoPrefill || '').replace(/\D/g, '');
  if (!concAlvo && /^\d{3,5}$/.test(manualInput)) {
    concAlvo = manualInput;
  }

  renderChipsHistoricoResultados_(concAlvo);

  if (concAlvo) {
    carregarResultadoNoModal_(concAlvo);
  } else if (Array.isArray(state.resultados) && state.resultados.length > 0) {
    carregarResultadoNoModal_(state.resultados[0].concurso);
  } else {
    limparCamposModalResultado_('');
  }

  document.getElementById('editResFeedback').innerHTML = '';
  document.getElementById('editResultadoModal')?.classList.remove('hidden');
}

function renderChipsHistoricoResultados_(concursoAtivo) {
  const wrap = document.getElementById('editResHistoricoWrap');
  const listaEl = document.getElementById('editResHistoricoLista');
  if (!wrap || !listaEl) return;

  const lista = Array.isArray(state.resultados) ? state.resultados : [];
  if (lista.length === 0) {
    wrap.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  wrap.classList.remove('hidden');
  listaEl.innerHTML = `<button type="button" class="pill-btn ${!concursoAtivo ? 'active' : ''}" onclick="limparCamposModalResultado_('')">＋ Novo</button>` +
    lista.slice(0, 30).map(r => {
      const ativo = String(r.concurso).trim() === String(concursoAtivo || '').trim();
      return `<button type="button" class="pill-btn ${ativo ? 'active' : ''}" onclick="carregarResultadoNoModal_('${escapeHtml(r.concurso)}')">Conc. ${escapeHtml(r.concurso)}</button>`;
    }).join('');
}

function limparCamposModalResultado_(numeroConcurso) {
  document.getElementById('editResConcurso').value = numeroConcurso || '';
  document.getElementById('editResDataApuracao').value = '';
  document.getElementById('editResDezenasTexto').value = '';
  document.getElementById('editResAcumulou').value = 'SIM';
  document.getElementById('editResValorProximo').value = '';
  document.getElementById('editResDataProximo').value = '';
  document.getElementById('editResFeedback').innerHTML = '';
  document.getElementById('btnExcluirResultado')?.classList.add('hidden');
  renderChipsHistoricoResultados_(numeroConcurso || '');
  sincronizarPreviewDezenasResultado();
}

function carregarResultadoNoModal_(concursoStr) {
  const alvo = String(concursoStr || '').replace(/\D/g, '');
  const existente = (state.resultados || []).find(r => String(r.concurso).trim() === alvo);

  if (!existente) {
    limparCamposModalResultado_(alvo);
    return;
  }

  document.getElementById('editResConcurso').value = existente.concurso || alvo;
  document.getElementById('editResDataApuracao').value = fmtDataAdmin_(existente.data_apuracao, '');
  document.getElementById('editResDezenasTexto').value = Array.isArray(existente.dezenas) ? existente.dezenas.join(' ') : '';
  document.getElementById('editResAcumulou').value = existente.acumulou ? 'SIM' : 'NAO';
  document.getElementById('editResValorProximo').value = existente.valor_estimado_proximo > 0
    ? Number(existente.valor_estimado_proximo).toFixed(2).replace('.', ',')
    : '';
  document.getElementById('editResDataProximo').value = fmtDataAdmin_(existente.data_proximo, '');
  document.getElementById('editResFeedback').innerHTML = '';
  document.getElementById('btnExcluirResultado')?.classList.remove('hidden');

  renderChipsHistoricoResultados_(alvo);
  sincronizarPreviewDezenasResultado();
}

function parseDezenasResultadoInput_() {
  const txt = document.getElementById('editResDezenasTexto')?.value || '';
  const nums = (txt.match(/\d+/g) || [])
    .map(n => parseInt(n, 10))
    .filter(n => !isNaN(n) && n >= 1 && n <= 60);
  return [...new Set(nums)].sort((a, b) => a - b).map(n => String(n).padStart(2, '0'));
}

function sincronizarPreviewDezenasResultado() {
  const prev = document.getElementById('editResDezenasPreview');
  if (!prev) return;
  const dezenas = parseDezenasResultadoInput_();
  if (dezenas.length === 0) {
    prev.innerHTML = '<span class="muted" style="font-size:0.8rem;">Digite as 6 dezenas ou toque em "Escolher (01 a 60)"</span>';
    return;
  }
  prev.innerHTML = dezenas.map(d => `<span class="ball" style="width:34px; height:34px; font-size:0.86rem;">${d}</span>`).join('') +
    (dezenas.length !== 6 ? `<span class="badge badge-amber" style="margin-left:6px;">${dezenas.length}/6</span>` : `<span class="badge badge-green" style="margin-left:6px;">6 OK</span>`);
}

function abrirSeletorDezenasResultado() {
  const atuais = parseDezenasResultadoInput_().slice(0, 6);
  state.dezenaPickerAlvo = {
    modo: 'resultado',
    jogoIdx: 0,
    selecionadas: atuais,
    focoValor: ''
  };
  renderModalSeletorDezenas();
  document.getElementById('dezenaPickerModal')?.classList.remove('hidden');
}

function fecharModalEditarResultado() {
  fecharSeletorDezena();
  document.getElementById('editResultadoModal')?.classList.add('hidden');
}

async function salvarResultadoConcursoAdmin() {
  const concurso = String(document.getElementById('editResConcurso')?.value || '').replace(/\D/g, '');
  const data_apuracao = fmtDataAdmin_(String(document.getElementById('editResDataApuracao')?.value || '').trim(), '');
  const dezenas = parseDezenasResultadoInput_();
  const acumulou = document.getElementById('editResAcumulou')?.value || 'SIM';
  const valor_estimado_proximo = parseNumeroBR(document.getElementById('editResValorProximo')?.value);
  const data_proximo = fmtDataAdmin_(String(document.getElementById('editResDataProximo')?.value || '').trim(), '');

  if (!concurso || parseInt(concurso, 10) <= 0) {
    showMsg('editResFeedback', 'Informe o número do concurso.', 'err');
    return;
  }
  if (dezenas.length !== 6) {
    showMsg('editResFeedback', `Informe exatamente 6 dezenas válidas de 01 a 60 (atual: ${dezenas.length}).`, 'err');
    return;
  }

  const btn = document.getElementById('btnSalvarResultado');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }

  try {
    const res = await apiPost({
      action: 'salvarResultadoConcurso',
      concurso,
      data_apuracao,
      dezenas,
      acumulou,
      valor_estimado_proximo,
      data_proximo
    });
    if (!res.success) throw new Error(res.message || 'Erro ao salvar resultado.');
    fecharModalEditarResultado();
    await carregarDashboard();
    alert(res.message || `Resultado do concurso ${concurso} salvo no histórico!`);
  } catch (err) {
    showMsg('editResFeedback', err.message || String(err), 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Salvar Resultado';
    }
  }
}

async function excluirResultadoConcursoAdmin() {
  const concurso = String(document.getElementById('editResConcurso')?.value || '').replace(/\D/g, '');
  if (!concurso) return;
  if (!confirm(`Excluir o resultado salvo do concurso ${concurso} do histórico?`)) return;

  try {
    const res = await apiPost({
      action: 'excluirResultadoConcurso',
      concurso
    });
    if (!res.success) throw new Error(res.message || 'Erro ao excluir resultado.');
    fecharModalEditarResultado();
    await carregarDashboard();
    alert(res.message || `Resultado do concurso ${concurso} removido.`);
  } catch (err) {
    showMsg('editResFeedback', err.message || String(err), 'err');
  }
}


// =========================================================================
// CONFIGURAÇÃO & TESTE DA CHAVE API ONESIGNAL (SUPER ADMIN)
// =========================================================================
function atualizarStatusCardOneSignalAdmin() {
  const card = document.getElementById('cardConfigPushOneSignal');
  const badge = document.getElementById('adminOneSignalOrigemBadge');
  if (!card) return;
  const ehSuper = typeof usuarioEhSuperAdmin === 'function' && usuarioEhSuperAdmin();
  card.classList.toggle('hidden', !ehSuper);
  if (!badge) return;
  if (state.onesignalOrigemChave === 'PAINEL_ADMIN') {
    badge.className = 'badge badge-green';
    badge.textContent = 'Painel Admin ✓';
  } else {
    badge.className = 'badge badge-blue';
    badge.textContent = 'Padrão GAS';
  }
}

async function salvarChaveOneSignalAdmin() {
  const inp = document.getElementById('adminOneSignalApiKey');
  const chave = String((inp && inp.value) || '').trim();
  if (!chave) {
    showMsg('feedbackOneSignalAdmin', 'Cole a nova App API Key (os_v2_app_...) gerada no OneSignal.', 'err');
    return;
  }

  const btn = document.getElementById('btnSalvarChaveOneSignal');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Validando...';
  }
  showMsg('feedbackOneSignalAdmin', '⏳ Validando chave junto ao OneSignal...', 'warn');

  try {
    const res = await apiPost({
      action: 'salvarChaveOneSignal',
      api_key: chave
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Falha ao salvar chave OneSignal.');
    }
    if (inp) inp.value = '';
    state.onesignalOrigemChave = res.origem_chave || 'PAINEL_ADMIN';
    atualizarStatusCardOneSignalAdmin();
    showMsg('feedbackOneSignalAdmin', `✅ ${escapeHtml(res.message || 'Chave salva!')}`, 'ok');
  } catch (err) {
    showMsg('feedbackOneSignalAdmin', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Salvar e Testar Chave';
    }
  }
}

async function testarPushOneSignalAdmin() {
  const btn = document.getElementById('btnTestarPushOneSignal');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enviando...';
  }
  showMsg('feedbackOneSignalAdmin', '⏳ Enviando Push de teste para o seu celular...', 'warn');

  try {
    const res = await apiPost({ action: 'testarPushOneSignal' });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Falha ao enviar Push de teste.');
    }
    showMsg('feedbackOneSignalAdmin', `✅ ${escapeHtml(res.message || 'Push enviado!')}`, 'ok');
  } catch (err) {
    showMsg('feedbackOneSignalAdmin', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔔 Testar Push no meu celular';
    }
  }
}


// =========================================================================
// REPETIR JOGOS DE UM CONCURSO ANTERIOR (BOLÕES FREQUENTES / QUALQUER BOLÃO)
// =========================================================================
let _repConcModoAtual = 'intervalo';
let _repConcValorManual = false;
let _repConcCatalogo = [];

function listarConcursosComJogosBolao_() {
  const mapa = {};
  (Array.isArray(state.rodadas) ? state.rodadas : []).forEach(r => {
    const jogos = Array.isArray(r.jogos) ? r.jogos : [];
    if (jogos.length === 0) return;
    const concursos = obterConcursosDaRodadaLocal(r);
    concursos.forEach(conc => {
      const cStr = String(conc || '').replace(/\D/g, '');
      if (!cStr) return;
      if (!mapa[cStr]) {
        mapa[cStr] = {
          concurso: cStr,
          num: parseInt(cStr, 10) || 0,
          jogos: [],
          vistos: new Set()
        };
      }
      jogos.forEach(jRaw => {
        const dez = normalizarDezenasJogo(jRaw);
        if (dez.length < 6) return;
        const chave = dez.join(' ');
        if (!mapa[cStr].vistos.has(chave)) {
          mapa[cStr].vistos.add(chave);
          mapa[cStr].jogos.push(dez);
        }
      });
    });
  });

  return Object.values(mapa)
    .filter(item => item.jogos.length > 0)
    .sort((a, b) => b.num - a.num);
}

function obterConcursosAlvoRepeticao_() {
  if (_repConcModoAtual === 'avulsos') {
    const txt = String(document.getElementById('repConcAvulsos')?.value || '').trim();
    if (!txt) return { ok: false, motivo: 'vazio', concursos: [], display: '' };

    const setNums = new Set();
    const partes = txt.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
    for (let i = 0; i < partes.length; i++) {
      const p = partes[i];
      const mFaixa = p.match(/^(\d{1,6})\s*[-–]\s*(\d{1,6})$/);
      if (mFaixa) {
        const a = parseInt(mFaixa[1], 10);
        const b = parseInt(mFaixa[2], 10);
        if (isNaN(a) || isNaN(b) || a <= 0 || b < a) {
          return { ok: false, motivo: `Intervalo inválido: "${p}".`, concursos: [], display: '' };
        }
        if ((b - a + 1) > 50) {
          return { ok: false, motivo: `Intervalo "${p}" excede o limite de 50 concursos.`, concursos: [], display: '' };
        }
        for (let k = a; k <= b; k++) setNums.add(k);
      } else if (/^\d{1,6}$/.test(p)) {
        const n = parseInt(p, 10);
        if (n > 0) setNums.add(n);
      } else {
        return { ok: false, motivo: `Valor inválido: "${p}". Use números separados por vírgula ou hífen.`, concursos: [], display: '' };
      }
    }

    const nums = [...setNums].sort((a, b) => a - b);
    if (nums.length === 0) return { ok: false, motivo: 'vazio', concursos: [], display: '' };
    if (nums.length > 50) {
      return { ok: false, motivo: `Máximo de 50 concursos por rodada (informados: ${nums.length}).`, concursos: [], display: '' };
    }
    const concursos = nums.map(n => String(n));
    const ehContiguo = (nums[nums.length - 1] - nums[0] + 1) === nums.length;
    const display = concursos.length === 1
      ? concursos[0]
      : (ehContiguo ? `${concursos[0]} a ${concursos[concursos.length - 1]}` : concursos.join(', '));
    return { ok: true, concursos, ehContiguo, display };
  }

  const ini = parseInt(String(document.getElementById('repConcInicio')?.value || '').replace(/\D/g, ''), 10);
  const fimRaw = parseInt(String(document.getElementById('repConcFim')?.value || '').replace(/\D/g, ''), 10);
  if (isNaN(ini) || ini <= 0) {
    return { ok: false, motivo: 'vazio', concursos: [], display: '' };
  }
  if (!isNaN(fimRaw) && fimRaw > 0 && fimRaw < ini) {
    return { ok: false, motivo: `O concurso final (${fimRaw}) não pode ser menor que o inicial (${ini}).`, concursos: [], display: '' };
  }
  const fim = (!isNaN(fimRaw) && fimRaw >= ini) ? fimRaw : ini;
  if ((fim - ini + 1) > 50) {
    return { ok: false, motivo: `Intervalo muito grande (${fim - ini + 1} concursos; máximo 50).`, concursos: [], display: '' };
  }
  const concursos = [];
  for (let c = ini; c <= fim; c++) concursos.push(String(c));
  const display = ini === fim ? String(ini) : `${ini} a ${fim}`;
  return { ok: true, concursos, ehContiguo: true, display };
}

function obterItemOrigemRepeticaoSelecionado_() {
  const selVal = String(document.getElementById('repConcOrigemSelect')?.value || '').trim();
  return _repConcCatalogo.find(item => item.concurso === selVal) || _repConcCatalogo[0] || null;
}

async function abrirModalRepetirConcurso(concursoPreSelecionado) {
  if (!usuarioEhAdminNoBolao()) return;

  _repConcCatalogo = listarConcursosComJogosBolao_();
  if (_repConcCatalogo.length === 0) {
    alert('Ainda não existe nenhum concurso com jogos cadastrados neste bolão para repetir.');
    return;
  }

  if (!Array.isArray(state.usuarios) || state.usuarios.length === 0) {
    await recarregarParticipantesCadastro();
  }

  const bolao = obterBolaoAtivoLocal();
  const valorBase = typeof obterValorJogoBaseBolao_ === 'function' ? obterValorJogoBaseBolao_(bolao) : 6;
  const subEl = document.getElementById('repConcModalSub');
  if (subEl) {
    subEl.textContent = bolao
      ? `${bolao.nome} • Base: ${formatBRL(valorBase)} por jogo de 6 dezenas`
      : `Base: ${formatBRL(valorBase)} por jogo de 6 dezenas`;
  }

  const sel = document.getElementById('repConcOrigemSelect');
  if (sel) {
    sel.innerHTML = _repConcCatalogo.map(item => {
      const custo1 = typeof calcularCustoListaJogos_ === 'function'
        ? calcularCustoListaJogos_(item.jogos, valorBase, 1)
        : { valorPorConcurso: 0 };
      const tagVal = valorBase > 0 ? ` • ${formatBRL(custo1.valorPorConcurso)}/conc.` : '';
      return `<option value="${escapeHtml(item.concurso)}">Concurso ${escapeHtml(item.concurso)} — ${item.jogos.length} jogo(s)${escapeHtml(tagVal)}</option>`;
    }).join('');

    const alvoPre = String(concursoPreSelecionado || '').replace(/\D/g, '');
    if (alvoPre && _repConcCatalogo.some(i => i.concurso === alvoPre)) {
      sel.value = alvoPre;
    } else {
      sel.value = _repConcCatalogo[0].concurso;
    }
  }

  // Sugere automaticamente o próximo concurso após o maior concurso já cadastrado no bolão
  const maiorConc = _repConcCatalogo[0] ? _repConcCatalogo[0].num : 0;
  const proximoConc = maiorConc > 0 ? String(maiorConc + 1) : '';
  const hoje = typeof hojeISO_ === 'function' ? hojeISO_() : '';

  const inpIni = document.getElementById('repConcInicio');
  const inpFim = document.getElementById('repConcFim');
  const inpAv = document.getElementById('repConcAvulsos');
  const inpDt = document.getElementById('repConcDataBilhete');
  const inpDtAv = document.getElementById('repConcDataBilheteAvulso');
  const fb = document.getElementById('repConcFeedback');

  if (inpIni) inpIni.value = proximoConc;
  if (inpFim) inpFim.value = proximoConc;
  if (inpAv) inpAv.value = proximoConc;
  if (inpDt) inpDt.value = hoje;
  if (inpDtAv) inpDtAv.value = hoje;
  if (fb) fb.innerHTML = '';

  _repConcValorManual = false;
  trocarModoRepetirConcurso('intervalo');
  aoTrocarOrigemRepetirConcurso();

  document.getElementById('repetirConcursoModal')?.classList.remove('hidden');
}

function fecharModalRepetirConcurso() {
  document.getElementById('repetirConcursoModal')?.classList.add('hidden');
}

function trocarModoRepetirConcurso(modo) {
  _repConcModoAtual = modo === 'avulsos' ? 'avulsos' : 'intervalo';
  const ehAv = _repConcModoAtual === 'avulsos';
  document.getElementById('btnRepModoIntervalo')?.classList.toggle('active', !ehAv);
  document.getElementById('btnRepModoAvulsos')?.classList.toggle('active', ehAv);
  document.getElementById('blocoRepModoIntervalo')?.classList.toggle('hidden', ehAv);
  document.getElementById('blocoRepModoAvulsos')?.classList.toggle('hidden', !ehAv);
  recalcularModalRepetirConcurso(false);
}

function aoTrocarOrigemRepetirConcurso() {
  const item = obterItemOrigemRepeticaoSelecionado_();
  const prevEl = document.getElementById('repConcJogosPreview');
  const resEl = document.getElementById('repConcJogosResumo');
  const bolao = obterBolaoAtivoLocal();
  const valorBase = typeof obterValorJogoBaseBolao_ === 'function' ? obterValorJogoBaseBolao_(bolao) : 6;

  if (!item) {
    if (prevEl) prevEl.innerHTML = '<div class="muted">Nenhum jogo encontrado.</div>';
    if (resEl) resEl.innerHTML = '';
    return;
  }

  const custo1 = typeof calcularCustoListaJogos_ === 'function'
    ? calcularCustoListaJogos_(item.jogos, valorBase, 1)
    : { totalJogos: item.jogos.length, totalApostasSimples: item.jogos.length, valorPorConcurso: 0 };

  if (resEl) {
    resEl.innerHTML = `<strong>${custo1.totalJogos} jogo(s)</strong> do Concurso <strong>${escapeHtml(item.concurso)}</strong> (${custo1.totalApostasSimples} aposta${custo1.totalApostasSimples > 1 ? 's' : ''} simples` +
      (valorBase > 0 ? ` • <strong>${formatBRL(custo1.valorPorConcurso)}</strong> por concurso` : '') + ')';
  }

  if (prevEl) {
    prevEl.innerHTML = item.jogos.map((j, idx) => {
      const comb = typeof calcularCombinacoesMega_ === 'function' ? calcularCombinacoesMega_(j.length) : 1;
      const precoJogo = valorBase > 0 ? formatBRL(comb * valorBase) : `${j.length} dez.`;
      return `
        <div class="rep-jogo-mini">
          <span class="muted" style="font-weight:700;">#${idx + 1}</span>
          <span class="rep-jogo-nums" style="flex:1;">${escapeHtml(j.join(' '))}</span>
          <span class="muted" style="font-size:0.74rem;">${j.length}d${valorBase > 0 ? ` • ${precoJogo}` : ''}</span>
        </div>
      `;
    }).join('');
  }

  _repConcValorManual = false;
  recalcularModalRepetirConcurso(true);
}

function aoDigitarValorManualRepetirConcurso() {
  _repConcValorManual = true;
  recalcularModalRepetirConcurso(false);
}

function recalcularValorAutoRepetirConcurso() {
  _repConcValorManual = false;
  recalcularModalRepetirConcurso(true);
}

function recalcularModalRepetirConcurso(forcarRecalculoValor) {
  const item = obterItemOrigemRepeticaoSelecionado_();
  const alvoConc = obterConcursosAlvoRepeticao_();
  const bolao = obterBolaoAtivoLocal();
  const ehComemFixo = typeof bolaoEhComemorativoFixo_ === 'function' && bolaoEhComemorativoFixo_(bolao);
  const valorCotaFixa = ehComemFixo ? obterValorCotaFixaBolao_(bolao) : 0;
  const valorBase = typeof obterValorJogoBaseBolao_ === 'function' ? obterValorJogoBaseBolao_(bolao) : 6;

  const infoConcEl = document.getElementById('repConcIntervaloInfo');
  const calcEl = document.getElementById('repConcCalcInfo');
  const valInp = document.getElementById('repConcValorTotal');
  const totalEl = document.getElementById('repPrevTotalCotas');
  const statusEl = document.getElementById('repPrevStatusCotas');
  const intEl = document.getElementById('repPrevValorInteira');
  const meiaEl = document.getElementById('repPrevValorMeia');
  const hintEl = document.getElementById('repConcHint');
  const btn = document.getElementById('btnConfirmarRepetirConcurso');

  const qtdConc = alvoConc.ok ? alvoConc.concursos.length : 1;

  if (infoConcEl) {
    if (alvoConc.ok) {
      infoConcEl.innerHTML = `<span style="color:#34d399;">✓ Valerá para <strong>${qtdConc} concurso${qtdConc > 1 ? 's' : ''}</strong>: ${escapeHtml(alvoConc.display)}</span>`;
    } else if (alvoConc.motivo === 'vazio') {
      infoConcEl.innerHTML = '<span style="color:#fbbf24;">Informe para quais concursos os jogos devem valer.</span>';
    } else {
      infoConcEl.innerHTML = `<span style="color:#f87171;">⚠️ ${escapeHtml(alvoConc.motivo)}</span>`;
    }
  }

  const custo = (item && typeof calcularCustoListaJogos_ === 'function')
    ? calcularCustoListaJogos_(item.jogos, valorBase, qtdConc)
    : { totalJogos: 0, totalApostasSimples: 0, valorPorConcurso: 0, valorTotal: 0 };

  if (valInp && (forcarRecalculoValor || !_repConcValorManual) && custo.valorTotal > 0) {
    valInp.value = custo.valorTotal.toFixed(2).replace('.', ',');
  }

  if (calcEl) {
    if (valorBase > 0 && custo.totalJogos > 0) {
      calcEl.innerHTML = `${custo.totalJogos} jogo(s) (${custo.totalApostasSimples} aposta${custo.totalApostasSimples > 1 ? 's' : ''} × ${formatBRL(valorBase)}) × ${qtdConc} concurso${qtdConc > 1 ? 's' : ''} = <strong style="color:#34d399;">${formatBRL(custo.valorTotal)}</strong>` +
        (_repConcValorManual ? ' <span style="color:#fbbf24;">(valor editado manualmente)</span>' : '');
    } else {
      calcEl.innerHTML = 'Informe o valor total da rodada.';
    }
  }

  const participantes = obterParticipantesPadraoBolao_();
  const totalCotas = Number(participantes.reduce((acc, p) => acc + p.fracao_cota, 0).toFixed(2));
  const ehInteiro = totalCotas > 0 && (Math.round(totalCotas * 100) % 100 === 0);
  const valorTotal = parseNumeroBR(valInp ? valInp.value : 0);

  if (totalEl) totalEl.textContent = totalCotas.toString().replace('.', ',');

  let motivoBloq = '';
  if (!item || item.jogos.length === 0) {
    motivoBloq = 'Selecione um concurso de origem com jogos válidos.';
  } else if (!alvoConc.ok) {
    motivoBloq = alvoConc.motivo === 'vazio' ? 'Informe os concursos de destino.' : alvoConc.motivo;
  } else if (valorTotal <= 0) {
    motivoBloq = 'Informe um valor total maior que R$ 0,00.';
  } else if (!ehComemFixo && totalCotas === 0) {
    motivoBloq = 'Configure a cota padrão dos membros em Admin → Bolões → Membros.';
  } else if (!ehComemFixo && !ehInteiro) {
    motivoBloq = 'A soma das cotas do bolão está fracionada. Ajuste em Admin → Bolões → Membros.';
  }

  if (statusEl) {
    if (!motivoBloq) {
      statusEl.className = 'badge badge-green';
      statusEl.textContent = ehComemFixo ? 'Cota Fixa ✓' : 'OK ✓';
    } else {
      statusEl.className = 'badge badge-amber';
      statusEl.textContent = 'Ajuste';
    }
  }

  if (hintEl) {
    hintEl.innerHTML = motivoBloq ? `<span style="color:#fbbf24;">💡 ${escapeHtml(motivoBloq)}</span>` : '';
  }

  const valorCota = ehComemFixo
    ? valorCotaFixa
    : (ehInteiro && valorTotal > 0 ? valorTotal / totalCotas : 0);
  if (intEl) intEl.textContent = formatBRL(valorCota);
  if (meiaEl) meiaEl.textContent = formatBRL(valorCota / 2);

  if (btn) btn.disabled = Boolean(motivoBloq);
}

function enviarRepeticaoParaFormulario() {
  const item = obterItemOrigemRepeticaoSelecionado_();
  if (!item || item.jogos.length === 0) return;

  const alvoConc = obterConcursosAlvoRepeticao_();
  const dataIso = _repConcModoAtual === 'avulsos'
    ? String(document.getElementById('repConcDataBilheteAvulso')?.value || '').trim()
    : String(document.getElementById('repConcDataBilhete')?.value || '').trim();
  const valStr = String(document.getElementById('repConcValorTotal')?.value || '').trim();

  fecharModalRepetirConcurso();

  const card = document.getElementById('cardAdminRodada');
  if (card) card.classList.remove('hidden');

  if (alvoConc.ok && alvoConc.concursos.length > 0) {
    const inpIni = document.getElementById('rodadaConcurso');
    const inpFim = document.getElementById('rodadaConcursoFim');
    if (inpIni) inpIni.value = alvoConc.concursos[0];
    if (inpFim) inpFim.value = alvoConc.concursos[alvoConc.concursos.length - 1];
  }
  const inpDt = document.getElementById('rodadaDataBilhete');
  if (inpDt && dataIso) inpDt.value = dataIso;

  importarJogosNoBuilder('novo', item.jogos, true);

  const inpVal = document.getElementById('rodadaValorTotal');
  if (inpVal && valStr) {
    inpVal.value = valStr;
    state.valorRodadaEditadoManualmente = _repConcValorManual;
  }

  renderAdminFormRodada();
  if (typeof atualizarPreviewIntervaloConcursos === 'function') {
    atualizarPreviewIntervaloConcursos();
  }
  recalcularPreviewRodada();

  if (card) {
    setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }
}

async function confirmarRepetirConcurso() {
  const item = obterItemOrigemRepeticaoSelecionado_();
  const alvoConc = obterConcursosAlvoRepeticao_();
  const valorTotal = parseNumeroBR(document.getElementById('repConcValorTotal')?.value);
  const dataIso = _repConcModoAtual === 'avulsos'
    ? String(document.getElementById('repConcDataBilheteAvulso')?.value || '').trim()
    : String(document.getElementById('repConcDataBilhete')?.value || '').trim();
  const dataBilhete = typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataIso) : dataIso;

  if (!item || item.jogos.length === 0) {
    showMsg('repConcFeedback', 'Nenhum jogo selecionado para repetir.', 'err');
    return;
  }
  if (!alvoConc.ok || alvoConc.concursos.length === 0) {
    showMsg('repConcFeedback', alvoConc.motivo || 'Informe os concursos de destino.', 'err');
    return;
  }
  if (valorTotal <= 0) {
    showMsg('repConcFeedback', 'Informe um valor total maior que R$ 0,00.', 'err');
    return;
  }

  const participantes = obterParticipantesPadraoBolao_();
  const ehComemFixo = typeof bolaoEhComemorativoFixo_ === 'function' && bolaoEhComemorativoFixo_();
  if (!ehComemFixo && participantes.length === 0) {
    showMsg('repConcFeedback', 'Configure as cotas dos membros em Admin → Bolões → Membros.', 'err');
    return;
  }

  const btn = document.getElementById('btnConfirmarRepetirConcurso');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }
  showMsg('repConcFeedback', '⏳ Criando rodada com os jogos repetidos...', 'warn');

  try {
    const res = await apiPost({
      action: 'criarRodada',
      adminId: state.user.id_usuario,
      descricao: alvoConc.display,
      valorTotal,
      concurso: alvoConc.concursos[0],
      concurso_inicio: alvoConc.concursos[0],
      concurso_fim: alvoConc.concursos[alvoConc.concursos.length - 1],
      concursos: alvoConc.concursos,
      data_bilhete: dataBilhete,
      jogos: item.jogos,
      participantes,
      agrupar_mesmo_intervalo: true
    });

    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Erro ao salvar jogos repetidos.');
    }

    fecharModalRepetirConcurso();
    await carregarDashboard({ forcarNova: true });
    alert(res.message || `Jogos do concurso ${item.concurso} repetidos para ${alvoConc.display} com sucesso!`);
  } catch (err) {
    showMsg('repConcFeedback', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔁 Repetir e Salvar';
    }
    recalcularModalRepetirConcurso(false);
  }
}

// =========================================================================
// DÉBITO RETROATIVO POR USUÁRIO (ADMIN)
// =========================================================================
function abrirModalDebitoRetroativo() {
  if (!usuarioEhAdminNoBolao()) return;
  const modal = document.getElementById('debitoRetroativoModal');
  const sel = document.getElementById('retroDebUsuarioSelect');
  const sub = document.getElementById('retroDebBolaoSub');
  if (!modal || !sel) return;

  const bolao = typeof obterBolaoAtivoLocal === 'function' ? obterBolaoAtivoLocal() : null;
  if (sub) {
    sub.textContent = bolao
      ? `Lançar pendência anterior em "${bolao.nome}"`
      : 'Lançar pendência anterior aos concursos cadastrados';
  }

  const usuariosOrdenados = [...(state.usuarios || [])].sort((a, b) =>
    String(a.nome || '').localeCompare(String(b.nome || ''))
  );
  if (usuariosOrdenados.length === 0) {
    sel.innerHTML = '<option value="">Nenhum participante neste bolão</option>';
  } else {
    sel.innerHTML = usuariosOrdenados.map(u =>
      `<option value="${escapeHtml(u.id_usuario)}">${escapeHtml(u.nome || u.id_usuario)}</option>`
    ).join('');
  }

  const inpVal = document.getElementById('retroDebValor');
  const inpData = document.getElementById('retroDebData');
  const inpDesc = document.getElementById('retroDebDescricao');
  const fb = document.getElementById('retroDebFeedback');
  if (inpVal) inpVal.value = '';
  if (inpData) inpData.value = '';
  if (inpDesc) inpDesc.value = '';
  if (fb) fb.innerHTML = '';

  renderListaDebitosRetroativosModal();
  modal.classList.remove('hidden');
}

function fecharModalDebitoRetroativo() {
  document.getElementById('debitoRetroativoModal')?.classList.add('hidden');
}

function renderListaDebitosRetroativosModal() {
  const wrap = document.getElementById('retroDebListaWrap');
  const listaEl = document.getElementById('listaDebitosRetroativosModal');
  if (!wrap || !listaEl) return;

  const retros = (state.participacoes || []).filter(p =>
    typeof ehParticipacaoDebitoRetroativo_ === 'function' && ehParticipacaoDebitoRetroativo_(p)
  );

  if (retros.length === 0) {
    wrap.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  wrap.classList.remove('hidden');
  listaEl.innerHTML = retros.map(p => {
    const info = typeof parsearInfoDebitoRetroativo_ === 'function'
      ? parsearInfoDebitoRetroativo_(p)
      : { data: '', descricao: 'Débito retroativo' };
    const dev = parseNumeroBR(p.valor_devido);
    const pag = parseNumeroBR(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));
    const badge = sal <= 0
      ? '<span class="badge badge-green">PAGO</span>'
      : (pag > 0 ? `<span class="badge badge-amber">Falta ${formatBRL(sal)}</span>` : `<span class="badge badge-red">Falta ${formatBRL(sal)}</span>`);
    const dataFmt = fmtDataAdmin_(info.data, '');
    const dataTxt = dataFmt ? ` • ${escapeHtml(dataFmt)}` : '';
    return `
      <div class="retro-deb-item">
        <div style="min-width:0; flex:1;">
          <strong>${escapeHtml(p.nome_usuario || p.id_usuario)}</strong>
          <div class="muted" style="font-size:0.78rem;">${escapeHtml(info.descricao)}${dataTxt}</div>
          <div class="muted" style="font-size:0.76rem;">Devido: <strong>${formatBRL(dev)}</strong> • Pago: <strong style="color:#34d399;">${formatBRL(pag)}</strong></div>
        </div>
        <div class="toolbar-inline" style="gap:6px;">
          ${badge}
          <button type="button" class="btn-danger icon-action-btn" title="Excluir débito retroativo" onclick="excluirDebitoRetroativoAdmin('${escapeHtml(p.id_participacao)}')">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

async function salvarDebitoRetroativoAdmin() {
  if (!usuarioEhAdminNoBolao()) return;

  const idUsuarioAlvo = String(document.getElementById('retroDebUsuarioSelect')?.value || '').trim();
  const valor = parseNumeroBR(document.getElementById('retroDebValor')?.value);
  const dataIso = String(document.getElementById('retroDebData')?.value || '').trim();
  const dataReferencia = dataIso && typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataIso) : dataIso;
  const descricao = String(document.getElementById('retroDebDescricao')?.value || '').trim() || 'Débito retroativo';

  if (!idUsuarioAlvo) {
    showMsg('retroDebFeedback', 'Selecione o participante.', 'err');
    return;
  }
  if (valor <= 0) {
    showMsg('retroDebFeedback', 'Informe um valor maior que R$ 0,00.', 'err');
    return;
  }

  const btn = document.getElementById('btnSalvarDebitoRetroativo');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Lançando...';
  }
  showMsg('retroDebFeedback', '⏳ Registrando débito retroativo...', 'warn');

  try {
    const res = await apiPost({
      action: 'criarDebitoRetroativo',
      bolao_id: state.bolaoId,
      id_usuario_alvo: idUsuarioAlvo,
      valor,
      data_referencia: dataReferencia,
      descricao
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Erro ao lançar débito retroativo.');
    }

    const inpVal = document.getElementById('retroDebValor');
    const inpDesc = document.getElementById('retroDebDescricao');
    if (inpVal) inpVal.value = '';
    if (inpDesc) inpDesc.value = '';

    await carregarDashboard({ forcarNova: true });
    renderListaDebitosRetroativosModal();
    showMsg('retroDebFeedback', `✅ ${escapeHtml(res.message || 'Débito retroativo lançado com sucesso!')}`, 'ok');
  } catch (err) {
    showMsg('retroDebFeedback', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Lançar Débito';
    }
  }
}

async function excluirDebitoRetroativoAdmin(idParticipacao) {
  if (!usuarioEhAdminNoBolao()) return;
  const idPart = String(idParticipacao || '').trim();
  if (!idPart) return;
  if (!confirm('Excluir este débito retroativo e recalcular o saldo do participante?')) return;

  showMsg('retroDebFeedback', '⏳ Excluindo débito retroativo...', 'warn');
  try {
    const res = await apiPost({
      action: 'excluirDebitoRetroativo',
      bolao_id: state.bolaoId,
      id_participacao: idPart
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Erro ao excluir débito retroativo.');
    }

    await carregarDashboard({ forcarNova: true });
    renderListaDebitosRetroativosModal();
    showMsg('retroDebFeedback', `✅ ${escapeHtml(res.message || 'Débito retroativo excluído!')}`, 'ok');
  } catch (err) {
    showMsg('retroDebFeedback', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  }
}

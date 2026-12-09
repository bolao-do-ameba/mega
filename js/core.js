// =========================================================================
// CORE — CONFIGURAÇÃO, ESTADO, API, MENU SANDUÍCHE, CARROSSEL TELA CHEIA E MODAL "i"
// =========================================================================
const GAS_API_URL = (window.BOLAO_CONFIG && window.BOLAO_CONFIG.GAS_API_URL) || '';
const ONESIGNAL_APP_ID = (window.BOLAO_CONFIG && window.BOLAO_CONFIG.ONESIGNAL_APP_ID) || '';

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

let state = {
  user: null,
  configPix: { NOME_RECEBEDOR: '', CHAVE_PIX: '', URL_PORTAL: '' },
  usuarios: [],
  rodadas: [],
  participacoes: [],
  resultados: [],
  devedoresAtuais: [],
  rankingHistorico: [],
  creditos: [],
  comprovantes: [],
  historicoDepositos: [],
  onesignalOrigemChave: '',
  filtroMeusDepositos: 'todos',
  filtroResumoDepositos: 'todos',
  escopoDepositosAdmin: 'todos',
  filtroUsuarioDepositosAdmin: '',
  comprovanteCompartilhadoPendente: null,
  meuCreditoDisponivel: 0,
  ocrPixPendente: null,
  modoLeitorPag: 'ocr',
  pendenciaSelecionada: null,
  arquivoAtual: null,
  sugestaoCadastroAtual: '',
  abaAtual: 'tabInicio',
  visaoJogosRodadas: 'ambos',
  ordemConcursosDesc: true,
  filtroMinhasTransferencias: 'todas',
  cameraStream: null,
  bolaoId: '',
  boloes: [],
  sessionToken: '',
  boloesAdmin: [],
  membrosPorBolao: {},
  dashboardCarregado: false,
  pushSincronizado: false,
  pushBannerDispensado: false,
  pushAutoTentado: false,
  jogosBuilderNovo: [[]],
  jogosBuilderEditar: [],
  dezenaPickerAlvo: null,
  ocrFotosLidas: 0,
  ocrValorAcumulado: 0,
  ocrLogsAcumulados: [],
  trocandoBolao: false,
  convite: {
    codigo: '',
    bolao: null,
    etapa: 'telefone',
    telefone: '',
    existe: null,
    primeiroNome: '',
    conviteAtivo: false,
    carregando: false,
    erro: '',
    bolaoAnteriorId: ''
  },
  convitePendente: null
};

// Carrossel compacto aparece nas telas operacionais; card de resultado Mega-Sena apenas em Rodadas & Concursos
const ABAS_COM_CARROSSEL_COMPACTO = new Set(['tabPagar', 'tabJogosRodadas', 'tabResumo']);
const ABAS_COM_RESULTADO = new Set(['tabJogosRodadas']);

// =========================================================================
// DICIONÁRIO DE EXPLICAÇÕES DO BOTÃO "i" (MODAL DE INFORMAÇÃO)
// =========================================================================
const INFO_MODAL_CONTENT = {
  login: {
    titulo: 'Acesso ao Portal',
    html: '<p>Entre com seu telefone (com DDD) e senha cadastrados.</p><p style="margin-top:8px;">O cadastro não é aberto nesta tela: para criar uma conta ou entrar em um novo bolão, acesse o <strong>link de convite</strong> enviado pelo administrador.</p>'
  },
  menu_lateral: {
    titulo: '☰ Menu Principal',
    html: '<p>Toque no ícone <strong>☰</strong> no canto superior esquerdo para abrir todos os menus do aplicativo: <strong>Meus Bolões</strong>, <strong>Pagar</strong>, <strong>Rodadas & Concursos</strong>, <strong>Resumo</strong>, <strong>Perfil</strong>, <strong>Tour</strong> e <strong>Admin</strong>.</p>'
  },
  boloes_carrossel: {
    titulo: '🎯 Meus Bolões',
    html: '<p>Arraste os cartões para a <strong>esquerda ou direita</strong> para navegar entre todos os bolões ativos do portal.</p><p style="margin-top:8px;">Nos bolões em que você já participa, toque para entrar. Nos bolões com <strong>🔒 cadeado</strong>, toque no cartão para solicitar aprovação aos administradores.</p>'
  },
  boloes_perfil: {
    titulo: '🎯 Bolões que Participo',
    html: '<p>Lista completa dos bolões em que você está vinculado, com seu papel (Membro ou Admin) e status de aprovação.</p><p style="margin-top:8px;">Toque em <strong>Abrir</strong> para alternar para outro bolão.</p>'
  },
  resultado: {
    titulo: '🎱 Resultado da Mega-Sena',
    html: '<p>Exibe o último concurso oficial apurado e guarda o histórico de todos os resultados consultados.</p><p style="margin-top:8px;">Administradores podem buscar um concurso ou intervalo (ex.: <code>3087-3090</code>) em <strong>🔄 Buscar</strong> ou cadastrar/corrigir concursos antigos em <strong>✏️ Retroativo</strong>.</p>'
  },
  push: {
    titulo: '🔔 Notificações Push',
    html: '<p>Receba avisos no celular quando sair resultado novo da Mega-Sena (incluindo alertas de Quadra, Quina e Sena), lembrete diário de cota em aberto e aprovação de convite.</p><ul><li><strong>iPhone (Safari):</strong> Compartilhar → <em>Adicionar à Tela de Início</em> → abra pelo ícone e toque em <strong>🔔 Push</strong>.</li><li><strong>Android (Chrome):</strong> abra no Chrome (fora do WhatsApp), toque em <strong>🔔 Push</strong> e clique em Permitir.</li></ul>'
  },
  pix: {
    titulo: '💸 Pix do Recebedor',
    html: '<p>Use o botão <strong>Copiar Pix</strong> para transferir ao recebedor deste bolão.</p><p style="margin-top:8px;">Logo abaixo você vê seu saldo atual (<strong>crédito disponível</strong> ou <strong>pendência</strong>) e pode tocar em <strong>Informar pagamento / adicionar crédito</strong> para enviar o comprovante ou cadastrar manualmente.</p>'
  },
  credito: {
    titulo: '💰 Crédito Antecipado',
    html: '<p>Você pode transferir um valor maior que suas pendências atuais (ou adiantar um valor sem dívidas em aberto). O excedente fica salvo como <strong>crédito disponível</strong> neste bolão e é abatido automaticamente nas próximas rodadas lançadas.</p>'
  },
  pendencias: {
    titulo: '📌 Pendências em Aberto',
    html: '<p>Lista todos os concursos em que você ainda possui saldo a pagar neste bolão. Toque em <strong>Anexar</strong> para enviar o comprovante e dar baixa automática.</p>'
  },
  comprovante: {
    titulo: '🧾 Registrar Pagamento ou Crédito',
    html: '<p>Você pode registrar seu pagamento de duas formas:</p><ul><li><strong>Comprovante (OCR):</strong> envie o PDF ou print (até 10 MB) para ler valor, recebedor e ID automaticamente;</li><li><strong>Cadastro Manual:</strong> informe valor, data e observação (com comprovante opcional).</li></ul><p style="margin-top:8px;">Se o valor informado for maior que a pendência selecionada, a diferença quita outras pendências ou vira <strong>crédito automático</strong> para as próximas rodadas.</p>'
  },
  jogos_rodadas: {
    titulo: '🎟️ Rodadas & Concursos',
    html: '<p><strong>Rodada</strong> é cada conjunto de jogos apostados para um ou mais concursos.</p><p style="margin-top:8px;">Use os filtros no topo para visualizar os jogos agrupados <strong>Por Concurso</strong>, <strong>Por Rodada</strong> ou <strong>Tudo</strong>. Administradores podem lançar novas rodadas em <strong>＋ Nova Rodada</strong> ou copiar todos os jogos de qualquer concurso anterior em <strong>🔁 Repetir Concurso</strong>.</p>'
  },
  jogos: {
    titulo: '🎟️ Concursos',
    html: '<p>Agrupa todos os jogos apostados por número de concurso. Bilhetes de <strong>Teimosinha</strong> (vários concursos seguidos) aparecem automaticamente em cada concurso em que valem.</p><p style="margin-top:8px;">Quando o resultado daquele concurso é publicado, os acertos acendem em verde e destacam <strong>Quadra</strong>, <strong>Quina</strong> e <strong>Sena</strong>. Administradores podem tocar em <strong>✏️</strong> para corrigir dezenas ou concursos.</p>'
  },
  rodadas: {
    titulo: '🎱 Rodadas',
    html: '<p>Agrupa automaticamente todos os jogos do mesmo intervalo de concursos (ex.: <strong>3087 a 3090</strong>) em um único card, exibindo o valor total gasto no selo vermelho e a seta de expandir/retrair no topo.</p><p style="margin-top:8px;">Administradores podem conferir pagamentos em <strong>💳 Pagamentos</strong>, editar em <strong>✏️</strong> ou excluir em <strong>🗑️</strong>.</p>'
  },
  resumo: {
    titulo: '📊 Resumo por Membro e Mês',
    html: '<p>Em cada mês aparecem duas linhas por membro: <strong>OUT</strong> (em vermelho) com o valor gasto em jogos naquele mês, e <strong>IN</strong> (em verde) com o valor depositado pelo participante.</p><p style="margin-top:8px;">A coluna <strong>Total</strong> fixa à direita mostra o <strong>saldo total</strong> do participante (positivo se houver crédito, negativo se houver pendência).</p>'
  },
  devedores: {
    titulo: '🚨 Devedores Atuais',
    html: '<p>Ranking em tempo real de quem possui saldo pendente neste bolão, ordenado do maior valor em aberto para o menor.</p>'
  },
  ranking: {
    titulo: '📜 Ranking Histórico',
    html: '<p>Total acumulado de cotas assumidas por cada participante ao longo de todos os concursos deste bolão.</p>'
  },
  minha_conta: {
    titulo: '💳 Minha Conta',
    html: '<p>Extrato individual do bolão selecionado com seu total de cotas, valor já pago, saldo devedor e acesso rápido aos seus comprovantes (<strong>📄</strong>) ou ao pagamento de itens em aberto.</p>'
  },
  perfil: {
    titulo: '👤 Perfil & Nome no Comprovante',
    html: '<p>Mantenha o campo <strong>Nome no comprovante</strong> igual ao nome impresso pelo seu banco nos comprovantes Pix para melhorar o reconhecimento automático.</p>'
  },
  tour: {
    titulo: '🧭 Tour Interativo',
    html: '<p>Faz um passeio guiado destacando na tela cada função principal do aplicativo, passo a passo.</p>'
  },
  admin_rodada: {
    titulo: '➕ Nova Rodada',
    html: '<p>Informe o concurso inicial e final, escolha a data no calendário e adicione os jogos (por 1 ou mais fotos, câmera ao vivo ou manual).</p><p style="margin-top:8px;">Todos os membros entram automaticamente com a <strong>cota configurada neste bolão</strong>. Se já existir uma rodada com o mesmo intervalo de concursos, os novos jogos e o valor são somados automaticamente na mesma rodada.</p>'
  },
  admin_ocr: {
    titulo: '📷 Múltiplas Fotos, OCR & Seletor 01–60',
    html: '<p>Para cada rodada você pode combinar:</p><ul><li><strong>1 ou mais fotos / PDFs:</strong> selecione várias fotos de uma vez ou tire fotos em sequência — os jogos são acumulados e os valores dos bilhetes somados automaticamente;</li><li><strong>Câmera ao vivo ou manual (01 a 60):</strong> toque em qualquer número para marcar ou desmarcar de 6 a 20 dezenas no modal.</li></ul>'
  },
  admin_pendentes: {
    titulo: '👥 Solicitações Pendentes',
    html: '<p>Lista quem acessou o link de convite do bolão selecionado e aguarda aprovação. Enquanto estiver pendente, a pessoa não vê jogos, valores nem chave Pix.</p>'
  },
  admin_boloes: {
    titulo: '🛠️ Gerenciar Bolões',
    html: '<p>Todos os bolões administrados por você aparecem aqui uma única vez. Clique em qualquer bolão para expandir e gerenciar:</p><ul><li>Nome, tipo, <strong>Valor do Jogo (6 dezenas)</strong> nos frequentes (padrão R$ 6,00) ou <strong>Valor da Cota Fixa</strong> nos comemorativos, cor, Recebedor, Chave Pix e Pasta Drive;</li><li>Link e código de convite (copiar, WhatsApp, pausar ou gerar novo código);</li><li>Lista de membros daquele bolão (definir <strong>cota padrão</strong>, papel, adicionar ou remover vínculo).</li></ul><p style="margin-top:8px;">Super Admins também podem criar novos bolões pelo botão <strong>＋ Criar bolão</strong> ou arquivar bolões existentes.</p>'
  },
  convite_tela: {
    titulo: '🍀 Acesso por Convite',
    html: '<p>Informe seu telefone com DDD para identificar se você já tem conta no portal ou criar uma nova. Após solicitar, o administrador precisa aprovar sua entrada.</p>'
  },
  historico_depositos: {
    titulo: '📜 Histórico de Depósitos',
    html: '<p>Todos os depósitos feitos neste bolão ficam registrados aqui com data, valor, observação e comprovante.</p><p style="margin-top:8px;">Você pode tocar em <strong>✏️ Editar</strong> para corrigir um valor ou data informados errados, ou em <strong>🗑️ Apagar</strong> para estornar o lançamento. Mesmo após editado ou apagado, o histórico completo de alterações fica gravado para transparência do bolão.</p>'
  },
  admin_push: {
    titulo: '🔔 Chave API OneSignal',
    html: '<p>Se o envio de notificações retornar <strong>HTTP 401</strong>, a chave antiga foi revogada ou expirou no OneSignal.</p><ol style="padding-left:18px; margin-top:8px;"><li>Acesse <strong>onesignal.com</strong> e abra o app do bolão;</li><li>Vá em <strong>Settings → Keys &amp; IDs</strong>;</li><li>Em <strong>App API Keys</strong>, clique em <strong>Add Key</strong>, dê um nome (ex.: <em>GAS Bolao</em>) e copie a chave que começa com <code>os_v2_app_...</code>;</li><li>Cole aqui e toque em <strong>Salvar e Testar Chave</strong>.</li></ol>'
  },
  pendente_tela: {
    titulo: '⏳ Aguardando Aprovação',
    html: '<p>Por privacidade, jogos, concursos, participantes e chave Pix só ficam visíveis depois que o administrador aprovar seu pedido. Toque em <strong>Verificar aprovação</strong> para consultar.</p>'
  }
};

function abrirInfoModal(chave) {
  const item = INFO_MODAL_CONTENT[chave];
  if (!item) return;
  document.getElementById('infoModalTitle').textContent = item.titulo;
  document.getElementById('infoModalBody').innerHTML = item.html;
  document.getElementById('infoModal').classList.remove('hidden');
}

function fecharInfoModal() {
  const modal = document.getElementById('infoModal');
  if (modal) modal.classList.add('hidden');
}

// =========================================================================
// MENU SANDUÍCHE LATERAL (DRAWER)
// =========================================================================
function abrirMenuLateral() {
  const backdrop = document.getElementById('sideMenuBackdrop');
  const drawer = document.getElementById('sideMenuDrawer');
  const btn = document.getElementById('btnMenuToggle');
  if (backdrop) backdrop.classList.remove('hidden');
  if (drawer) drawer.classList.remove('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function fecharMenuLateral() {
  const backdrop = document.getElementById('sideMenuBackdrop');
  const drawer = document.getElementById('sideMenuDrawer');
  const btn = document.getElementById('btnMenuToggle');
  if (backdrop) backdrop.classList.add('hidden');
  if (drawer) drawer.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

function selecionarMenuAba(tabId, btnEl) {
  fecharMenuLateral();
  trocarAba(tabId, btnEl);
}

// =========================================================================
// ONESIGNAL v16 — PUSH SEMPRE ATIVO E SINCRONIZAÇÃO AUTOMÁTICA
// =========================================================================
window.OneSignalDeferred = window.OneSignalDeferred || [];

function obterStatusPermissaoPush() {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission || 'default';
}

function ehDispositivoIOS() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function ocultarBannerPushSessao() {
  state.pushBannerDispensado = true;
  document.getElementById('pushAutoBanner')?.classList.add('hidden');
}

function atualizarInterfaceStatusPush() {
  const btn = document.getElementById('btnPush');
  const banner = document.getElementById('pushAutoBanner');
  const bannerTxt = document.getElementById('pushAutoBannerTexto');
  const btnBanner = document.getElementById('btnPushAutoAtivar');
  const status = obterStatusPermissaoPush();
  const configurado = Boolean(ONESIGNAL_APP_ID && !ONESIGNAL_APP_ID.includes('COLE_AQUI'));

  if (btn) {
    if (status === 'granted') {
      btn.textContent = '🔔 Ativo';
      btn.className = 'btn-secondary btn-sm';
    } else {
      btn.textContent = '🔔 Push';
      btn.className = 'btn-warning btn-sm';
    }
  }

  if (!banner) return;
  if (!state.user || !configurado || status === 'granted' || state.pushBannerDispensado) {
    banner.classList.add('hidden');
    return;
  }

  banner.classList.remove('hidden');
  if (status === 'unsupported') {
    if (bannerTxt) {
      bannerTxt.innerHTML = ehDispositivoIOS()
        ? '🔔 Para receber notificações no iPhone, toque em <strong>Compartilhar → Adicionar à Tela de Início</strong> e abra o app pelo ícone.'
        : '🔔 Este navegador não suporta notificações Push. Abra no Chrome ou Safari para receber avisos.';
    }
    if (btnBanner) btnBanner.classList.add('hidden');
  } else if (status === 'denied') {
    if (bannerTxt) {
      bannerTxt.innerHTML = '🔕 As notificações foram bloqueadas neste navegador. Libere nas configurações do site para receber resultados e cobranças.';
    }
    if (btnBanner) btnBanner.classList.add('hidden');
  } else {
    if (bannerTxt) {
      bannerTxt.innerHTML = '🔔 Ative as notificações para receber resultados da Mega-Sena e avisos de cobrança automaticamente.';
    }
    if (btnBanner) btnBanner.classList.remove('hidden');
  }
}

async function sincronizarPushUsuarioAtual(OneSignal) {
  if (!state.user || !state.user.id_usuario) return;
  const externalId = 'mega_' + state.user.id_usuario;

  try {
    await OneSignal.login(externalId);
  } catch (_) {}

  if (obterStatusPermissaoPush() === 'granted') {
    try {
      if (OneSignal.User && OneSignal.User.PushSubscription && typeof OneSignal.User.PushSubscription.optIn === 'function') {
        await OneSignal.User.PushSubscription.optIn();
      }
    } catch (_) {}

    if (!state.pushSincronizado && state.sessionToken) {
      state.pushSincronizado = true;
      try {
        await apiPost({
          action: 'salvarPushSubscription',
          id_usuario: state.user.id_usuario,
          subscriptionJson: 'ONESIGNAL:' + externalId
        });
      } catch (_) {
        state.pushSincronizado = false;
      }
    }
  }

  atualizarInterfaceStatusPush();
}

function garantirPushSempreAtivo() {
  atualizarInterfaceStatusPush();
  if (!state.user || !state.user.id_usuario) return;
  if (!ONESIGNAL_APP_ID || ONESIGNAL_APP_ID.includes('COLE_AQUI')) return;

  window.OneSignalDeferred.push(async function(OneSignal) {
    const status = obterStatusPermissaoPush();

    if (status === 'granted') {
      await sincronizarPushUsuarioAtual(OneSignal);
      return;
    }

    // Em Android/Desktop, tenta pedir permissão automaticamente na primeira entrada da sessão
    if (status === 'default' && !ehDispositivoIOS() && !state.pushAutoTentado) {
      state.pushAutoTentado = true;
      try {
        await OneSignal.Notifications.requestPermission();
      } catch (_) {}
    }

    await sincronizarPushUsuarioAtual(OneSignal);
  });
}

if (ONESIGNAL_APP_ID && !ONESIGNAL_APP_ID.includes('COLE_AQUI')) {
  window.OneSignalDeferred.push(async function(OneSignal) {
    const basePath = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : window.location.pathname.replace(/\/[^/]*$/, '/');

    const initConfig = { appId: ONESIGNAL_APP_ID };
    if (basePath !== '/') {
      initConfig.serviceWorkerPath = basePath.replace(/^\//, '') + 'OneSignalSDKWorker.js';
      initConfig.serviceWorkerParam = { scope: basePath };
    }

    await OneSignal.init(initConfig);

    try {
      OneSignal.Notifications.addEventListener('permissionChange', async function() {
        await sincronizarPushUsuarioAtual(OneSignal);
      });
    } catch (_) {}

    if (state.user && state.user.id_usuario) {
      await garantirPushSempreAtivo();
    }
  });
}

async function ativarNotificacoesPush() {
  if (!ONESIGNAL_APP_ID || ONESIGNAL_APP_ID.includes('COLE_AQUI')) {
    alert('Configure o ONESIGNAL_APP_ID no arquivo config.js.');
    return;
  }

  if (obterStatusPermissaoPush() === 'unsupported') {
    alert(ehDispositivoIOS()
      ? 'No iPhone, toque em Compartilhar → Adicionar à Tela de Início pelo Safari e abra pelo ícone do app para ativar o Push.'
      : 'Este navegador não suporta notificações Push.');
    return;
  }

  const btn = document.getElementById('btnPush');
  const btnBanner = document.getElementById('btnPushAutoAtivar');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Ativando...';
  }
  if (btnBanner) {
    btnBanner.disabled = true;
    btnBanner.textContent = 'Ativando...';
  }

  window.OneSignalDeferred.push(async function(OneSignal) {
    try {
      const jaPermitido = obterStatusPermissaoPush() === 'granted';
      if (!jaPermitido) {
        await OneSignal.Notifications.requestPermission();
      }

      if (obterStatusPermissaoPush() !== 'granted') {
        alert('Permissão não concedida. No iPhone, adicione o site à Tela de Início pelo Safari antes de ativar.');
        return;
      }

      state.pushSincronizado = false;
      await sincronizarPushUsuarioAtual(OneSignal);
      alert(jaPermitido
        ? 'Notificações Push já estão ativas e sincronizadas neste dispositivo!'
        : 'Notificações Push ativadas! A partir de agora ficarão sempre ativas neste dispositivo.');
    } catch (err) {
      alert('Erro ao ativar Push: ' + (err.message || err));
    } finally {
      if (btn) btn.disabled = false;
      if (btnBanner) {
        btnBanner.disabled = false;
        btnBanner.textContent = 'Ativar agora';
      }
      atualizarInterfaceStatusPush();
    }
  });
}

// =========================================================================
// COMUNICAÇÃO COM GOOGLE APPS SCRIPT
// =========================================================================
async function apiPost(payload) {
  if (!GAS_API_URL || GAS_API_URL.includes('COLE_AQUI')) {
    throw new Error('Configure a variável GAS_API_URL no arquivo config.js.');
  }

  const acoesPublicas = new Set([
    'login',
    'validarConvite',
    'verificarTelefoneConvite',
    'solicitarEntradaConvite'
  ]);
  const requisicao = { ...(payload || {}) };

  if (state.sessionToken && !['login', 'validarConvite', 'verificarTelefoneConvite'].includes(requisicao.action)) {
    requisicao.session_token = state.sessionToken;
  }
  if (state.user && !acoesPublicas.has(requisicao.action)) {
    if (!requisicao.id_usuario) requisicao.id_usuario = state.user.id_usuario;
    if (!requisicao.bolao_id && state.bolaoId) requisicao.bolao_id = state.bolaoId;
  }

  const resp = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(requisicao)
  });
  const text = await resp.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('Resposta inesperada do servidor GAS.');
  }
}

// =========================================================================
// UTILITÁRIOS COMPARTILHADOS
// =========================================================================
function formatBRL(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizarHexCor6(cor, fallback = '#10b981') {
  const s = String(cor || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  }
  return fallback;
}

function showMsg(elId, msg, tipo = 'ok') {
  const el = document.getElementById(elId);
  if (!el) return;
  const cls = tipo === 'err' ? 'alert-err' : tipo === 'warn' ? 'alert-warn' : 'alert-ok';
  el.innerHTML = `<div class="alert ${cls}">${msg}</div>`;
}

function extrairChaveMes(dataStr) {
  const rawBruto = String(dataStr || '').trim();
  if (!rawBruto) return { key: '0000-00', label: 'Sem data' };
  const raw = (typeof formatarDataBR_ === 'function' ? formatarDataBR_(rawBruto, '') : '') || rawBruto;

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const mBR = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mBR) {
    const mes = parseInt(mBR[2], 10);
    const ano = mBR[3];
    if (mes >= 1 && mes <= 12) {
      return { key: `${ano}-${String(mes).padStart(2, '0')}`, label: `${meses[mes - 1]} / ${ano}` };
    }
  }

  const mISO = raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mISO) {
    const ano = mISO[1];
    const mes = parseInt(mISO[2], 10);
    if (mes >= 1 && mes <= 12) {
      return { key: `${ano}-${String(mes).padStart(2, '0')}`, label: `${meses[mes - 1]} / ${ano}` };
    }
  }

  const d = new Date(raw);
  if (!isNaN(d.getTime())) {
    const mes = d.getMonth() + 1;
    const ano = d.getFullYear();
    return { key: `${ano}-${String(mes).padStart(2, '0')}`, label: `${meses[mes - 1]} / ${ano}` };
  }

  return { key: '0000-00', label: 'Sem data' };
}

function obterConcursosDaRodadaLocal(rodada) {
  if (Array.isArray(rodada.concursos) && rodada.concursos.length > 0) {
    return rodada.concursos.map(c => String(c).replace(/\D/g, '')).filter(Boolean);
  }
  const ini = parseInt(String(rodada.concurso_inicio || rodada.concurso || '').replace(/\D/g, ''), 10);
  const fim = parseInt(String(rodada.concurso_fim || rodada.concurso || '').replace(/\D/g, ''), 10);
  if (!isNaN(ini) && ini > 0) {
    const fimVal = !isNaN(fim) && fim >= ini && (fim - ini) < 50 ? fim : ini;
    const lista = [];
    for (let c = ini; c <= fimVal; c++) lista.push(String(c));
    return lista;
  }
  return [];
}

function obterDisplayConcursoRodada(rodada) {
  const lista = obterConcursosDaRodadaLocal(rodada);
  if (lista.length === 1) return lista[0];
  if (lista.length > 1) return `${lista[0]} a ${lista[lista.length - 1]}`;
  if (rodada && rodada.concurso_display) return String(rodada.concurso_display);
  return '';
}

function formatarDescricaoRodadaConcursos_(concursoIni, concursoFim, fallback = '') {
  const ini = parseInt(String(concursoIni || '').replace(/\D/g, ''), 10);
  const fimRaw = parseInt(String(concursoFim || '').replace(/\D/g, ''), 10);
  if (!isNaN(ini) && ini > 0) {
    const fim = (!isNaN(fimRaw) && fimRaw >= ini) ? fimRaw : ini;
    return `${ini} a ${fim}`;
  }
  return String(fallback || '').trim();
}

function concursosListaEhContigua_(lista) {
  if (!Array.isArray(lista) || lista.length <= 1) return true;
  const nums = lista.map(c => parseInt(String(c).replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
  if (nums.length !== lista.length) return true;
  return (nums[nums.length - 1] - nums[0] + 1) === nums.length;
}

function obterTituloPadraoRodada_(rodada) {
  if (!rodada) return 'Rodada';
  const lista = obterConcursosDaRodadaLocal(rodada);
  if (lista.length > 0) {
    if (!concursosListaEhContigua_(lista)) return lista.join(', ');
    return `${lista[0]} a ${lista[lista.length - 1]}`;
  }
  return String(rodada.descricao || rodada.id_rodada || 'Rodada').trim();
}

function obterChaveAgrupamentoRodada_(rodada) {
  if (!rodada) return '';
  const lista = obterConcursosDaRodadaLocal(rodada);
  if (lista.length > 0) {
    if (!concursosListaEhContigua_(lista)) return 'av_' + lista.join('_');
    return `${lista[0]}_${lista[lista.length - 1]}`;
  }
  return 'id_' + String(rodada.id_rodada || '');
}

function formatarDataBR_(valor, fallback = '') {
  if (valor === null || valor === undefined) return fallback;

  const formatarObjetoDateBR_ = dt => {
    if (!(dt instanceof Date) || isNaN(dt.getTime())) return '';
    try {
      const parts = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).formatToParts(dt);
      const d = (parts.find(p => p.type === 'day') || {}).value || '';
      const m = (parts.find(p => p.type === 'month') || {}).value || '';
      const y = (parts.find(p => p.type === 'year') || {}).value || '';
      if (d && m && y) return `${d}/${m}/${y}`;
    } catch (_) {}
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  if (valor instanceof Date) {
    return formatarObjetoDateBR_(valor) || fallback;
  }

  const s = String(valor).trim();
  if (!s) return fallback;

  // Timestamp ISO completo (ex: 2026-08-12T03:00:00.000Z) -> converte no fuso America/Sao_Paulo
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const dtIso = new Date(s);
    const fmt = formatarObjetoDateBR_(dtIso);
    if (fmt) return fmt;
  }

  // Já no formato brasileiro dd/mm/aaaa (com ou sem hora "HH:mm" após a data)
  const mBR = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:\b|\s|$)/);
  if (mBR) {
    const d = parseInt(mBR[1], 10);
    const m = parseInt(mBR[2], 10);
    const y = parseInt(mBR[3], 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= 2100) {
      return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
  }

  // Formato ISO simples YYYY-MM-DD (sem hora -> não sofre deslocamento de fuso)
  const mISO = s.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})(?:\b|\s|$)/);
  if (mISO) {
    const y = parseInt(mISO[1], 10);
    const m = parseInt(mISO[2], 10);
    const d = parseInt(mISO[3], 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= 2100) {
      return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
  }

  // Fallback para Date.toString() (ex: Wed Aug 12 2026 00:00:00 GMT-0300)
  if (/\b(GMT|UTC|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/i.test(s)) {
    const dtTxt = new Date(s);
    const fmt = formatarObjetoDateBR_(dtTxt);
    if (fmt) return fmt;
  }

  return s;
}

function dataBRParaISO_(dataStr) {
  const s = String(dataStr || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const br = formatarDataBR_(s, '');
    if (br) return dataBRParaISO_(br);
  }
  const mISO = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mISO) return `${mISO[1]}-${mISO[2]}-${mISO[3]}`;
  const mBR = s.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (mBR) {
    return `${mBR[3]}-${String(mBR[2]).padStart(2, '0')}-${String(mBR[1]).padStart(2, '0')}`;
  }
  return '';
}

function dataISOParaBR_(dataStr) {
  const s = String(dataStr || '').trim();
  if (!s) return '';
  return formatarDataBR_(s, s);
}

function hojeISO_() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parsearJogosTexto(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const jogosValidos = [];
  const erros = [];

  linhas.forEach((linha, idx) => {
    const nums = (linha.match(/\d+/g) || [])
      .map(n => parseInt(n, 10))
      .filter(n => n >= 1 && n <= 60);
    const unicos = [...new Set(nums)].sort((a, b) => a - b);

    if (unicos.length >= 6 && unicos.length <= 20) {
      jogosValidos.push(unicos.map(n => String(n).padStart(2, '0')));
    } else {
      erros.push(`Jogo ${idx + 1}: ${unicos.length} dezena(s) válida(s) (precisa entre 6 e 20).`);
    }
  });

  return { jogosValidos, erros };
}

function atualizarPreviewJogos() {
  const txt = document.getElementById('rodadaJogosTexto')?.value || '';
  const infoEl = document.getElementById('previewJogosInfo');
  if (!infoEl) return;
  if (!txt.trim()) {
    infoEl.innerHTML = '0 jogos completos';
    return;
  }
  const { jogosValidos, erros } = parsearJogosTexto(txt);
  let html = `<span style="color:#34d399;"><strong>${jogosValidos.length}</strong> jogo(s) válido(s)</span>`;
  if (erros.length > 0) {
    html += `<br/><span style="color:#fbbf24;">⚠️ ${erros.join(' | ')}</span>`;
  }
  infoEl.innerHTML = html;
}

function arquivoParaBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Falha ao preparar arquivo para envio ao Drive.'));
    reader.readAsDataURL(file);
  });
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function calcularSimilaridade(a, b) {
  const n1 = normalizarTexto(a);
  const n2 = normalizarTexto(b);
  if (!n1 || !n2) return 0;
  if (n1 === n2) return 1;

  const stopwords = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E']);
  const t1 = n1.split(' ').filter(t => t.length > 1 && !stopwords.has(t));
  const t2 = n2.split(' ').filter(t => t.length > 1 && !stopwords.has(t));
  const set2 = new Set(t2);
  const inter = t1.filter(t => set2.has(t)).length;
  const uniao = new Set([...t1, ...t2]).size;
  const jaccard = uniao > 0 ? inter / uniao : 0;

  const maxLen = Math.max(n1.length, n2.length);
  const levSim = maxLen > 0 ? 1 - (levenshtein(n1, n2) / maxLen) : 0;
  const contido = (n1.includes(n2) || n2.includes(n1)) ? 0.2 : 0;

  return Math.min(1, Number((jaccard * 0.55 + levSim * 0.35 + contido).toFixed(2)));
}

function aplicarConfigPixNaInterface() {
  try {
    const overrideRaw = localStorage.getItem('bolao_ameba_pix_override');
    if (overrideRaw) {
      const ov = JSON.parse(overrideRaw);
      if (ov && ov.NOME_RECEBEDOR) state.configPix.NOME_RECEBEDOR = ov.NOME_RECEBEDOR;
      if (ov && ov.CHAVE_PIX) state.configPix.CHAVE_PIX = ov.CHAVE_PIX;
    }
  } catch (_) {}

  const recEl = document.getElementById('pixRecebedor');
  const chaveEl = document.getElementById('pixChave');
  if (recEl) recEl.textContent = state.configPix.NOME_RECEBEDOR || '-';
  if (chaveEl) chaveEl.textContent = state.configPix.CHAVE_PIX || '-';
}

// =========================================================================
// IDENTIDADE, PERMISSÕES E CARROSSEL TELA CHEIA (MEUS BOLÕES)
// =========================================================================
function obterBolaoAtivoLocal() {
  return (state.boloes || []).find(b => String(b.bolao_id || '') === String(state.bolaoId || '')) || null;
}

function obterValorCotaFixaBolao_(bolaoObj) {
  const b = bolaoObj || obterBolaoAtivoLocal();
  if (!b) return 0;
  const raw = b.valor_cota_fixa;
  if (typeof raw === 'number') return isNaN(raw) ? 0 : Number(raw.toFixed(2));
  const s = String(raw || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!s) return 0;
  const num = s.includes(',')
    ? parseFloat(s.replace(/\./g, '').replace(',', '.'))
    : parseFloat(s);
  return isNaN(num) || num <= 0 ? 0 : Number(num.toFixed(2));
}

function bolaoEhComemorativo_(bolaoObj) {
  const b = bolaoObj || obterBolaoAtivoLocal();
  if (!b) return false;
  return String(b.tipo || '').trim().toUpperCase() === 'COMEMORATIVO';
}

function bolaoEhComemorativoFixo_(bolaoObj) {
  const b = bolaoObj || obterBolaoAtivoLocal();
  if (!b) return false;
  return bolaoEhComemorativo_(b) && obterValorCotaFixaBolao_(b) > 0;
}

function obterConcursoAlvoBolao_(bolaoObj) {
  const b = bolaoObj || obterBolaoAtivoLocal();
  if (!b || !bolaoEhComemorativo_(b)) return '';
  const digits = String(b.concurso_alvo || '').replace(/\D/g, '');
  const num = parseInt(digits, 10);
  return (!isNaN(num) && num > 0) ? String(num) : '';
}

function ehParticipacaoDebitoRetroativo_(p) {
  if (!p) return false;
  const idPart = String(p.id_participacao || '').trim().toUpperCase();
  const idRod = String(p.id_rodada || '').trim().toUpperCase();
  return idPart.startsWith('RETRO_') || idRod.startsWith('RETRO|') || idRod.startsWith('RETRO_');
}

function parsearInfoDebitoRetroativo_(p) {
  const raw = String((p && p.id_rodada) || '').trim();
  if (raw.toUpperCase().startsWith('RETRO|')) {
    const partes = raw.split('|');
    const data = String(partes[1] || '').trim();
    const descricao = partes.slice(2).join('|').trim() || 'Débito retroativo';
    return { data, descricao };
  }
  return { data: '', descricao: 'Débito retroativo' };
}

function obterValorJogoBaseBolao_(bolaoObj) {
  const b = bolaoObj || obterBolaoAtivoLocal();
  if (!b) return 6;
  const raw = b.valor_jogo_base;
  let num = 0;
  if (typeof raw === 'number') {
    num = isNaN(raw) ? 0 : raw;
  } else {
    const s = String(raw || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
    if (s) {
      num = s.includes(',') ? (parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0) : (parseFloat(s) || 0);
    }
  }
  if (num > 0) return Number(num.toFixed(2));
  return String(b.tipo || 'FREQUENTE').trim().toUpperCase() === 'FREQUENTE' ? 6 : 0;
}

function calcularCombinacoesMega_(qtdDezenas) {
  const n = parseInt(qtdDezenas, 10);
  if (isNaN(n) || n < 6 || n > 20) return 0;
  let res = 1;
  for (let i = 1; i <= 6; i++) {
    res = (res * (n - 6 + i)) / i;
  }
  return Math.round(res);
}

function calcularCustoListaJogos_(jogosArr, valorJogoBase, qtdConcursos) {
  const lista = Array.isArray(jogosArr) ? jogosArr : [];
  const base = Number((Number(valorJogoBase) || 0).toFixed(2));
  const multConc = Math.max(1, parseInt(qtdConcursos, 10) || 1);

  let totalJogos = 0;
  let totalApostasSimples = 0;
  const porQtdDezenas = {};

  lista.forEach(j => {
    const k = Array.isArray(j) ? j.length : 0;
    const comb = calcularCombinacoesMega_(k);
    if (comb <= 0) return;
    totalJogos += 1;
    totalApostasSimples += comb;
    porQtdDezenas[k] = (porQtdDezenas[k] || 0) + 1;
  });

  const valorPorConcurso = Number((totalApostasSimples * base).toFixed(2));
  const valorTotal = Number((valorPorConcurso * multConc).toFixed(2));
  return {
    totalJogos,
    totalApostasSimples,
    valorBase: base,
    qtdConcursos: multConc,
    valorPorConcurso,
    valorTotal,
    porQtdDezenas
  };
}

function obterMinhaSituacaoComemorativo_() {
  const bolao = obterBolaoAtivoLocal();
  if (!bolaoEhComemorativoFixo_(bolao) || !state.user) return null;

  const valorCota = obterValorCotaFixaBolao_(bolao);
  const meuUid = String(state.user.id_usuario || '').trim();
  const idRodadaFixa = 'COTA_FIXA_' + String(bolao.bolao_id || '').trim();

  const euLista = (state.usuarios || []).find(u => String(u.id_usuario || '').trim() === meuUid);
  const partFixa = (state.participacoes || []).find(p =>
    String(p.id_usuario || '').trim() === meuUid &&
    (String(p.id_rodada || '').trim() === idRodadaFixa || String(p.id_participacao || '').startsWith('CF_'))
  );

  let minhaCota = 1;
  if (euLista && euLista.cota_padrao !== undefined && euLista.cota_padrao !== null && String(euLista.cota_padrao).trim() !== '') {
    minhaCota = Number(euLista.cota_padrao);
  } else if (partFixa && partFixa.fracao_cota !== undefined && partFixa.fracao_cota !== null) {
    minhaCota = Number(partFixa.fracao_cota);
  } else if (bolao.minha_cota !== undefined && bolao.minha_cota !== null && String(bolao.minha_cota).trim() !== '') {
    minhaCota = Number(bolao.minha_cota);
  }
  if (isNaN(minhaCota) || minhaCota < 0) minhaCota = 1;
  minhaCota = Number(minhaCota.toFixed(2));

  const parseV = v => {
    if (typeof parseNumeroBR === 'function') return parseNumeroBR(v);
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    const s = String(v || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
    if (!s) return 0;
    return s.includes(',') ? (parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0) : (parseFloat(s) || 0);
  };

  const valorDevido = Number((minhaCota * valorCota).toFixed(2));
  const valorPago = partFixa ? Number(parseV(partFixa.valor_pago).toFixed(2)) : 0;
  const saldoAberto = Math.max(0, Number((valorDevido - valorPago).toFixed(2)));
  const cotaMinimaPaga = valorPago > 0 ? Math.ceil(Number((valorPago / valorCota).toFixed(4))) : 1;

  return {
    bolao,
    valorCota,
    minhaCota,
    valorDevido,
    valorPago,
    saldoAberto,
    cotaMinimaPaga,
    partFixa: partFixa || null
  };
}

function usuarioEhSuperAdmin() {
  return Boolean(state.user && (
    state.user.super_admin === true ||
    String(state.user.super_admin || '').toUpperCase() === 'SIM'
  ));
}

function usuarioEhAdminNoBolao() {
  const bolao = obterBolaoAtivoLocal();
  return Boolean(state.user && (
    usuarioEhSuperAdmin() ||
    String(bolao && bolao.papel || '').toLowerCase() === 'admin_bolao'
  ));
}

function atualizarOffsetMenuFixo_() {
  const hdr = document.getElementById('appHeader');
  if (!hdr || hdr.classList.contains('hidden')) return;
  const altura = Math.ceil(hdr.getBoundingClientRect().height || 0);
  if (altura > 0) {
    document.documentElement.style.setProperty('--header-sticky-offset', altura + 'px');
  }
}

function atualizarVisibilidadeTopoPorAba(tabId) {
  const aba = tabId || state.abaAtual || 'tabInicio';
  const bolao = obterBolaoAtivoLocal();
  const ehComem = bolaoEhComemorativo_(bolao);
  const mostrarCarrossel = ABAS_COM_CARROSSEL_COMPACTO.has(aba);
  const mostrarResultado = ABAS_COM_RESULTADO.has(aba) && !ehComem;

  const bannerMega = document.getElementById('cardUltimoResultado');
  if (bannerMega) {
    bannerMega.classList.toggle('hidden', !mostrarResultado);
  }

  const compactWrap = document.getElementById('bolaoCompactCarouselWrap');
  if (compactWrap) {
    const temBoloes = (state.boloes || []).some(b =>
      ['APROVADO', 'PENDENTE'].includes(String(b.status_membro || '').toUpperCase())
    );
    compactWrap.classList.toggle('hidden', !mostrarCarrossel || !temBoloes);
  }

  document.querySelectorAll('#topQuickNav .top-quick-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === aba);
  });

  const brandTitle = document.getElementById('headerBrandTitle');
  if (brandTitle) {
    brandTitle.textContent = (aba === 'tabInicio' || !bolao) ? 'Bolão do Ameba' : bolao.nome;
  }

  atualizarOffsetMenuFixo_();
}

function renderizarCarrosselCompactoBoloes() {
  const track = document.getElementById('bolaoCompactCarouselTrack');
  if (!track) return;

  const visiveis = (state.boloes || []).filter(b =>
    ['APROVADO', 'PENDENTE'].includes(String(b.status_membro || '').toUpperCase())
  );

  if (visiveis.length === 0) {
    track.innerHTML = '';
    return;
  }

  track.innerHTML = visiveis.map(b => {
    const idEnc = encodeURIComponent(String(b.bolao_id || ''));
    const statusMembro = String(b.status_membro || '').toUpperCase();
    const isAtivo = String(b.bolao_id) === String(state.bolaoId);
    const isPendente = statusMembro === 'PENDENTE';
    const cor = normalizarHexCor6(b.cor_tema, '#10b981');
    const valorCotaFixaCard = obterValorCotaFixaBolao_(b);
    const valorJogoCard = obterValorJogoBaseBolao_(b);
    const tipoCardSub = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO'
      ? (valorCotaFixaCard > 0 ? `Comemorativo • ${formatBRL(valorCotaFixaCard)}/cota` : 'Comemorativo')
      : (valorJogoCard > 0 ? `Frequente • ${formatBRL(valorJogoCard)}/jogo` : 'Frequente');
    const subTxt = isPendente
      ? 'Pendente'
      : (isAtivo ? (valorCotaFixaCard > 0 ? `Selecionado • ${formatBRL(valorCotaFixaCard)}/cota` : 'Selecionado') : tipoCardSub);

    const onclickFn = isPendente
      ? `abrirPendenteDoCarrossel('${idEnc}')`
      : `trocarBolaoAtivo('${idEnc}', true)`;

    return `
      <button type="button"
        class="bolao-compact-card ${isAtivo ? 'active' : ''}"
        style="--card-accent:${cor}"
        data-bolao-id="${escapeHtml(b.bolao_id)}"
        onclick="${onclickFn}">
        <div style="min-width:0; flex:1;">
          <div class="bolao-compact-name">🍀 ${escapeHtml(b.nome)}</div>
          <div class="bolao-compact-sub">${escapeHtml(subTxt)}</div>
        </div>
        ${isAtivo ? '<span class="badge badge-green">ATIVO</span>' : (isPendente ? '<span class="badge badge-amber">⏳</span>' : '')}
      </button>
    `;
  }).join('');

  const ativoEl = track.querySelector('.bolao-compact-card.active');
  if (ativoEl && ABAS_COM_CARROSSEL_COMPACTO.has(state.abaAtual)) {
    setTimeout(() => {
      try { ativoEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (_) {}
    }, 30);
  }
}

function atualizarIdentidadeBolao() {
  const bolao = obterBolaoAtivoLocal();
  const corValida = normalizarHexCor6(bolao && bolao.cor_tema, '#10b981');
  // Cor do bolão atua apenas no preenchimento gradiente/borda dos cards (botões mantêm --primary fixo)
  document.documentElement.style.setProperty('--bolao-accent', corValida);

  const badgeRodada = document.getElementById('adminRodadaBolaoBadge');
  if (badgeRodada) badgeRodada.textContent = bolao ? bolao.nome : '';

  const drawerBolao = document.getElementById('drawerActiveBolao');
  if (drawerBolao) drawerBolao.textContent = bolao ? `• ${bolao.nome}` : '';

  atualizarVisibilidadeTopoPorAba(state.abaAtual);
  renderizarCarrosselBoloes();
  renderizarCarrosselCompactoBoloes();
  if (typeof renderMeusBoloesPerfil === 'function') renderMeusBoloesPerfil();
}

function obterResumoBolaoCard_(b) {
  const isAtivo = String(b && b.bolao_id || '') === String(state.bolaoId || '');
  const temCamposApi = b && (
    b.valor_pendente !== undefined ||
    b.total_jogos !== undefined ||
    b.total_concursos !== undefined ||
    b.total_rodadas !== undefined
  );

  let valorPendente = Number(b && b.valor_pendente || 0) || 0;
  let totalJogos = parseInt(b && b.total_jogos, 10) || 0;
  let totalConcursos = parseInt(b && b.total_concursos, 10) || 0;
  let totalRodadas = parseInt(b && b.total_rodadas, 10) || 0;

  // Para o bolão ativo já carregado, recalcula ao vivo a partir do estado atual
  if (isAtivo && state.dashboardCarregado) {
    const meuUid = String(state.user && state.user.id_usuario || '').trim();
    const parseVal = v => {
      if (typeof parseNumeroBR === 'function') return parseNumeroBR(v);
      const s = String(v || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
      if (!s) return 0;
      return s.includes(',') ? (parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0) : (parseFloat(s) || 0);
    };

    valorPendente = Number(
      (state.participacoes || [])
        .filter(p => String(p.id_usuario || '').trim() === meuUid)
        .reduce((acc, p) => acc + Math.max(0, parseVal(p.valor_devido) - parseVal(p.valor_pago)), 0)
        .toFixed(2)
    );

    const setConcursos = new Set();
    const setRodadas = new Set();
    let somaJogos = 0;

    (state.rodadas || []).forEach(r => {
      const jogosR = Array.isArray(r.jogos) ? r.jogos : [];
      somaJogos += jogosR.length;
      const concs = obterConcursosDaRodadaLocal(r);
      concs.forEach(c => setConcursos.add(c));
      setRodadas.add(obterChaveAgrupamentoRodada_(r));
    });

    totalJogos = somaJogos;
    totalConcursos = setConcursos.size;
    totalRodadas = setRodadas.size;
    return { disponivel: true, valorPendente, totalJogos, totalConcursos, totalRodadas };
  }

  return {
    disponivel: Boolean(temCamposApi),
    valorPendente: Number(valorPendente.toFixed(2)),
    totalJogos,
    totalConcursos,
    totalRodadas
  };
}

function renderizarCarrosselBoloes() {
  const track = document.getElementById('boloesCarouselTrack');
  const dotsWrap = document.getElementById('boloesCarouselDots');
  const counterEl = document.getElementById('boloesCarouselCounter');
  if (!track || !dotsWrap) return;

  const visiveis = (state.boloes || []).filter(b => {
    const stMembro = String(b.status_membro || '').toUpperCase();
    const stBolao = String(b.status || 'ATIVO').toUpperCase();
    return stMembro === 'APROVADO' || stMembro === 'PENDENTE' || stBolao === 'ATIVO';
  });

  if (visiveis.length === 0) {
    if (counterEl) counterEl.textContent = '';
    dotsWrap.classList.add('hidden');
    dotsWrap.innerHTML = '';
    track.innerHTML = `
      <div class="bolao-hero-card" style="--card-accent:#10b981; margin:0 auto;">
        <div class="bolao-hero-top">
          <span class="bolao-hero-icon">🍀</span>
          <span class="badge badge-blue">SEM BOLÕES</span>
        </div>
        <div class="bolao-hero-mid">
          <div class="bolao-hero-name">Nenhum bolão ativo</div>
          <div class="bolao-hero-meta">Aguarde o administrador criar um bolão ou acesse um link de convite.</div>
        </div>
      </div>
    `;
    return;
  }

  const idxAtivo = Math.max(0, visiveis.findIndex(b => String(b.bolao_id) === String(state.bolaoId)));
  if (counterEl) {
    counterEl.textContent = visiveis.length > 1 ? `${idxAtivo + 1}/${visiveis.length}` : '1/1';
  }

  const lockSvgGrande = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2.5" ry="2.5"></rect>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      <circle cx="12" cy="16" r="1.4" fill="currentColor"></circle>
    </svg>
  `;

  track.innerHTML = visiveis.map(b => {
    const idEnc = encodeURIComponent(String(b.bolao_id || ''));
    const statusMembro = String(b.status_membro || '').toUpperCase();
    const statusBolao = String(b.status || 'ATIVO').toUpperCase();
    const isAprovado = statusMembro === 'APROVADO';
    const isPendente = statusMembro === 'PENDENTE';
    const isBloqueado = !isAprovado && !isPendente;
    const isAtivo = isAprovado && String(b.bolao_id) === String(state.bolaoId);
    const cor = normalizarHexCor6(b.cor_tema, '#10b981');

    let badgeHtml = `<span class="badge badge-green">ATIVO</span>`;
    if (isPendente) badgeHtml = `<span class="badge badge-amber">⏳ PENDENTE</span>`;
    else if (isBloqueado) badgeHtml = `<span class="badge badge-amber">🔒 BLOQUEADO</span>`;
    else if (statusBolao !== 'ATIVO') badgeHtml = `<span class="badge badge-blue">${escapeHtml(statusBolao)}</span>`;
    else if (isAtivo) badgeHtml = `<span class="badge badge-green">ATUAL</span>`;

    const valorCotaFixaHero = obterValorCotaFixaBolao_(b);
    const valorJogoHero = obterValorJogoBaseBolao_(b);
    const tipoLabel = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO'
      ? (valorCotaFixaHero > 0 ? `Comemorativo • Cota ${formatBRL(valorCotaFixaHero)}` : 'Comemorativo')
      : (valorJogoHero > 0 ? `Frequente • Jogo ${formatBRL(valorJogoHero)}` : 'Frequente');
    const papelLabel = isPendente
      ? 'Aguardando aprovação'
      : (isBloqueado
          ? 'Sem acesso'
          : (String(b.papel || '').toLowerCase() === 'admin_bolao' ? 'Administrador' : 'Participante'));

    const onclickFn = isAprovado
      ? `abrirBolaoDoInicio('${idEnc}')`
      : (isPendente
          ? `abrirPendenteDoCarrossel('${idEnc}')`
          : `abrirModalSolicitarBolao('${idEnc}')`);

    const ctaTexto = isPendente
      ? 'Aguardando liberação'
      : (isBloqueado
          ? 'Toque para pedir acesso'
          : (isAtivo ? 'Bolão selecionado' : 'Toque para entrar'));

    const ctaBtn = isPendente
      ? `<span class="badge badge-amber">Ver status →</span>`
      : (isBloqueado
          ? `<span class="btn-warning btn-sm">Solicitar →</span>`
          : `<span class="btn-primary btn-sm">Abrir →</span>`);

    let corpoCentralHtml = '';
    if (isBloqueado) {
      corpoCentralHtml = `
        <div class="bolao-lock-showcase" aria-label="Bolão bloqueado">${lockSvgGrande}</div>
        <div class="bolao-lock-hint">Toque para solicitar aprovação aos administradores</div>
      `;
    } else if (isPendente) {
      corpoCentralHtml = `
        <div class="bolao-lock-showcase" aria-label="Aguardando aprovação">${lockSvgGrande}</div>
        <div class="bolao-lock-hint">Solicitação enviada • aguardando liberação</div>
      `;
    } else {
      const stats = obterResumoBolaoCard_(b);
      if (stats.disponivel) {
        corpoCentralHtml = `
          <div class="bolao-hero-stats">
            <div class="bolao-stat-box">
              <div class="bolao-stat-label">Pendente</div>
              <div class="bolao-stat-value ${stats.valorPendente > 0 ? 'is-debt' : 'is-ok'}">${formatBRL(stats.valorPendente)}</div>
            </div>
            <div class="bolao-stat-box">
              <div class="bolao-stat-label">Jogos</div>
              <div class="bolao-stat-value">${stats.totalJogos}</div>
            </div>
            <div class="bolao-stat-box">
              <div class="bolao-stat-label">Concursos</div>
              <div class="bolao-stat-value">${stats.totalConcursos}</div>
            </div>
            <div class="bolao-stat-box">
              <div class="bolao-stat-label">Rodadas</div>
              <div class="bolao-stat-value">${stats.totalRodadas}</div>
            </div>
          </div>
        `;
      }
    }

    const topIcon = isAprovado ? '🍀' : '🔒';
    const cardCls = `bolao-hero-card ${isAtivo ? 'active' : ''} ${isPendente ? 'pending' : ''} ${isBloqueado ? 'locked' : ''}`;

    return `
      <button type="button"
        class="${cardCls}"
        style="--card-accent:${cor}"
        data-bolao-id="${escapeHtml(b.bolao_id)}"
        onclick="${onclickFn}">
        <div class="bolao-hero-top">
          <span class="bolao-hero-icon">${topIcon}</span>
          ${badgeHtml}
        </div>
        <div class="bolao-hero-mid">
          <div class="bolao-hero-name">${escapeHtml(b.nome)}</div>
          <div class="bolao-hero-meta">
            <span>${tipoLabel}</span>
            <span>•</span>
            <span>${papelLabel}</span>
          </div>
          ${corpoCentralHtml}
        </div>
        <div class="bolao-hero-cta">
          <span class="muted">${ctaTexto}</span>
          ${ctaBtn}
        </div>
      </button>
    `;
  }).join('');

  if (visiveis.length > 1) {
    dotsWrap.classList.remove('hidden');
    dotsWrap.innerHTML = visiveis.map((b, i) => `
      <button type="button"
        class="carousel-dot ${i === idxAtivo ? 'active' : ''}"
        aria-label="Ir para ${escapeHtml(b.nome)}"
        onclick="rolarCarrosselParaIndice(${i})"></button>
    `).join('');
  } else {
    dotsWrap.classList.add('hidden');
    dotsWrap.innerHTML = '';
  }

  if (state.abaAtual === 'tabInicio') {
    centralizarCardAtivoCarrossel();
  }
}

function centralizarCardAtivoCarrossel() {
  const track = document.getElementById('boloesCarouselTrack');
  if (!track) return;
  const cardAtivo = track.querySelector('.bolao-hero-card.active') || track.querySelector('.bolao-hero-card');
  if (cardAtivo) {
    setTimeout(() => {
      cardAtivo.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }, 40);
  }
}

function rolarCarrosselParaIndice(idx) {
  const track = document.getElementById('boloesCarouselTrack');
  if (!track) return;
  const cards = track.querySelectorAll('.bolao-hero-card');
  if (cards[idx]) {
    cards[idx].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

function sincronizarDotsCarrossel() {
  const track = document.getElementById('boloesCarouselTrack');
  const dots = document.querySelectorAll('#boloesCarouselDots .carousel-dot');
  const counterEl = document.getElementById('boloesCarouselCounter');
  if (!track || dots.length === 0) return;

  const cards = [...track.querySelectorAll('.bolao-hero-card')];
  const center = track.scrollLeft + (track.clientWidth / 2);
  let maisProximo = 0;
  let menorDist = Infinity;

  cards.forEach((c, idx) => {
    const cCenter = c.offsetLeft + (c.offsetWidth / 2);
    const dist = Math.abs(cCenter - center);
    if (dist < menorDist) {
      menorDist = dist;
      maisProximo = idx;
    }
  });

  dots.forEach((d, idx) => d.classList.toggle('active', idx === maisProximo));
  if (counterEl && cards.length > 1) {
    counterEl.textContent = `${maisProximo + 1}/${cards.length}`;
  }
}

function abrirPendenteDoCarrossel(bolaoIdEnc) {
  const id = decodeURIComponent(String(bolaoIdEnc || ''));
  const b = (state.boloes || []).find(item => String(item.bolao_id) === id);
  if (!b) return;
  state.convitePendente = {
    bolao_id: b.bolao_id,
    bolao_anterior_id: state.bolaoId || '',
    nome: b.nome || 'Bolão',
    cor_tema: b.cor_tema || '#f59e0b',
    tipo: b.tipo || 'FREQUENTE',
    status_membro: 'PENDENTE'
  };
  if (typeof exibirTelaPendente === 'function') exibirTelaPendente();
}

function abrirModalSolicitarBolao(bolaoIdEnc) {
  const id = decodeURIComponent(String(bolaoIdEnc || '')).trim();
  const b = (state.boloes || []).find(item => String(item.bolao_id) === id);
  if (!b) return;

  const cor = normalizarHexCor6(b.cor_tema, '#10b981');
  const tipoLabel = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO' ? 'Comemorativo' : 'Frequente';

  const idInput = document.getElementById('solicitarBolaoId');
  const cardEl = document.getElementById('solicitarBolaoCard');
  const nomeEl = document.getElementById('solicitarBolaoNome');
  const tipoEl = document.getElementById('solicitarBolaoTipo');
  const fbEl = document.getElementById('solicitarBolaoFeedback');
  const btnEl = document.getElementById('btnConfirmarSolicitarBolao');

  if (idInput) idInput.value = b.bolao_id;
  if (cardEl) cardEl.style.setProperty('--card-accent', cor);
  if (nomeEl) nomeEl.textContent = b.nome || 'Bolão';
  if (tipoEl) tipoEl.textContent = tipoLabel;
  if (fbEl) fbEl.innerHTML = '';
  if (btnEl) {
    btnEl.disabled = false;
    btnEl.textContent = 'Solicitar Aprovação';
  }

  document.getElementById('solicitarBolaoModal')?.classList.remove('hidden');
}

function fecharModalSolicitarBolao() {
  document.getElementById('solicitarBolaoModal')?.classList.add('hidden');
}

async function confirmarSolicitacaoBolao() {
  const bolaoId = String(document.getElementById('solicitarBolaoId')?.value || '').trim();
  if (!bolaoId) return;

  const btn = document.getElementById('btnConfirmarSolicitarBolao');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enviando...';
  }
  const fb = document.getElementById('solicitarBolaoFeedback');
  if (fb) fb.innerHTML = '';

  try {
    const res = await apiPost({
      action: 'solicitarEntradaBolaoLogado',
      bolao_id: bolaoId
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Não foi possível enviar a solicitação.');
    }

    if (Array.isArray(res.boloes) && res.boloes.length > 0) {
      state.boloes = res.boloes;
    } else {
      const alvo = (state.boloes || []).find(item => String(item.bolao_id) === bolaoId);
      if (alvo) alvo.status_membro = res.status_membro || 'PENDENTE';
    }

    renderizarCarrosselBoloes();
    renderizarCarrosselCompactoBoloes();
    if (typeof renderMeusBoloesPerfil === 'function') renderMeusBoloesPerfil();

    showMsg(
      'solicitarBolaoFeedback',
      `✅ ${escapeHtml(res.message || 'Solicitação enviada! Os administradores foram notificados.')}`,
      'ok'
    );
    if (btn) btn.textContent = 'Solicitação enviada ✓';

    setTimeout(() => {
      fecharModalSolicitarBolao();
    }, 1500);
  } catch (err) {
    showMsg('solicitarBolaoFeedback', escapeHtml(err.message || String(err)), 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Solicitar Aprovação';
    }
  }
}

function mostrarOverlayTrocaBolao(nomeBolao) {
  state.trocandoBolao = true;
  const modal = document.getElementById('bolaoLoadingModal');
  const sub = document.getElementById('bolaoLoadingSub');
  if (sub) sub.textContent = nomeBolao ? String(nomeBolao) : '';
  if (modal) modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function ocultarOverlayTrocaBolao() {
  state.trocandoBolao = false;
  const modal = document.getElementById('bolaoLoadingModal');
  if (modal) modal.classList.add('hidden');
  const drawer = document.getElementById('sideMenuDrawer');
  const drawerAberto = drawer && !drawer.classList.contains('hidden');
  if (!drawerAberto) document.body.style.overflow = '';
}

function limparEstadoTemporarioBolao_() {
  state.dashboardCarregado = false;
  state.usuarios = [];
  state.rodadas = [];
  state.participacoes = [];
  state.devedoresAtuais = [];
  state.rankingHistorico = [];
  state.creditos = [];
  state.comprovantes = [];
  state.historicoDepositos = [];
  state.filtroUsuarioDepositosAdmin = '';
  state.meuCreditoDisponivel = 0;
  state.ocrPixPendente = null;
  state.configPix = { NOME_RECEBEDOR: '-', CHAVE_PIX: '-', URL_PORTAL: state.configPix.URL_PORTAL || '' };
  try { localStorage.removeItem('bolao_ameba_pix_override'); } catch (_) {}
  document.getElementById('cardAdminRodada')?.classList.add('hidden');
  if (typeof fecharLeitor === 'function') fecharLeitor();
}

async function abrirBolaoDoInicio(bolaoIdEnc) {
  const alvoId = decodeURIComponent(String(bolaoIdEnc || '')).trim();
  if (!alvoId || state.trocandoBolao) return;

  const alvo = (state.boloes || []).find(b =>
    String(b.bolao_id || '') === alvoId &&
    String(b.status_membro || '').toUpperCase() === 'APROVADO'
  );
  if (!alvo) return;

  const mudou = alvoId !== String(state.bolaoId || '');
  const precisaCarregar = mudou || !state.dashboardCarregado;

  if (precisaCarregar) {
    mostrarOverlayTrocaBolao(alvo.nome);
    await new Promise(resolve => setTimeout(resolve, 35));
  }

  try {
    if (mudou) limparEstadoTemporarioBolao_();

    state.bolaoId = alvoId;
    state.user.bolao_id = alvoId;
    state.user.perfil = (usuarioEhSuperAdmin() || String(alvo.papel || '').toLowerCase() === 'admin_bolao') ? 'admin' : 'user';
    localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));

    atualizarBadgesEPermissoes();
    atualizarIdentidadeBolao();
    trocarAba('tabPagar');

    if (precisaCarregar) {
      await carregarDashboard();
    }
  } finally {
    if (precisaCarregar) ocultarOverlayTrocaBolao();
  }
}

async function trocarBolaoAtivo(bolaoIdEnc, manterAbaAtual) {
  const novoId = decodeURIComponent(String(bolaoIdEnc || '')).trim();
  if (!novoId || novoId === String(state.bolaoId || '') || state.trocandoBolao) return;

  const alvo = (state.boloes || []).find(b =>
    String(b.bolao_id || '') === novoId &&
    String(b.status_membro || '').toUpperCase() === 'APROVADO'
  );
  if (!alvo) return;

  mostrarOverlayTrocaBolao(alvo.nome);
  await new Promise(resolve => setTimeout(resolve, 35));

  try {
    limparEstadoTemporarioBolao_();

    state.bolaoId = novoId;
    state.user.bolao_id = novoId;
    state.user.perfil = (usuarioEhSuperAdmin() || String(alvo.papel || '').toLowerCase() === 'admin_bolao') ? 'admin' : 'user';
    localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));

    atualizarBadgesEPermissoes();
    atualizarIdentidadeBolao();

    if (!manterAbaAtual || (state.abaAtual === 'tabAdmin' && !usuarioEhAdminNoBolao())) {
      trocarAba('tabPagar');
    }
    await carregarDashboard();
  } finally {
    ocultarOverlayTrocaBolao();
  }
}

function atualizarBadgesEPermissoes() {
  const isAdmin = usuarioEhAdminNoBolao();
  const ehSuper = usuarioEhSuperAdmin();
  const labelPapel = ehSuper ? 'SUPER ADMIN' : (isAdmin ? 'ADMIN' : 'MEMBRO');
  const classeBadge = isAdmin ? 'badge badge-amber' : 'badge badge-green';

  const roleBadge = document.getElementById('userRoleBadge');
  if (roleBadge) {
    roleBadge.textContent = labelPapel;
    roleBadge.className = classeBadge;
  }

  const drawerRole = document.getElementById('drawerUserRole');
  if (drawerRole) {
    drawerRole.textContent = labelPapel;
    drawerRole.className = classeBadge;
  }

  const drawerName = document.getElementById('drawerUserName');
  if (drawerName && state.user) {
    drawerName.textContent = state.user.nome || 'Participante';
  }

  document.getElementById('menuAdminBtn')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('btnAbrirCadastroJogos')?.classList.toggle('hidden', !isAdmin);
  if (!isAdmin) {
    document.getElementById('cardAdminRodada')?.classList.add('hidden');
    document.getElementById('btnAbrirRepetirConcurso')?.classList.add('hidden');
  }
  document.getElementById('adminBuscaResultadoWrap')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('tourAdminGuideCard')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('btnAbrirDebitoRetroativo')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('btnAbrirModalCriarBolao')?.classList.toggle('hidden', !ehSuper);
  document.getElementById('cardConfigPushOneSignal')?.classList.toggle('hidden', !ehSuper);
}

// =========================================================================
// AUTENTICAÇÃO, SESSÃO E NAVEGAÇÃO
// =========================================================================
async function carregarComprovanteCompartilhadoDoCache_() {
  const params = new URLSearchParams(window.location.search || '');
  const flagComp = String(params.get('compartilhado') || '').trim();
  if (!flagComp) return false;

  // Limpa o parâmetro da URL imediatamente para evitar reprocessar em refresh
  try {
    const urlLimpa = new URL(window.location.href);
    urlLimpa.searchParams.delete('compartilhado');
    window.history.replaceState({}, '', urlLimpa.toString());
  } catch (_) {}

  if (flagComp === 'erro') {
    state.comprovanteCompartilhadoPendente = {
      erro: 'Não foi possível ler o arquivo compartilhado pelo aplicativo do banco. Tente anexar manualmente.'
    };
    return true;
  }

  if (typeof caches === 'undefined') return false;

  try {
    const cache = await caches.open('bolao-share-target-v1');
    const baseHref = window.location.href;
    const metaKey = new URL('./__shared_comprovante_meta__', baseHref).href;
    const fileKey = new URL('./__shared_comprovante_file__', baseHref).href;

    const metaResp = await cache.match(metaKey);
    const fileResp = await cache.match(fileKey);

    let meta = null;
    if (metaResp) {
      try { meta = await metaResp.json(); } catch (_) { meta = null; }
    }

    let file = null;
    if (fileResp) {
      const blob = await fileResp.blob();
      if (blob && blob.size > 0) {
        const nomeHeader = fileResp.headers.get('X-File-Name');
        const fileName = (meta && meta.fileName)
          || (nomeHeader ? decodeURIComponent(nomeHeader) : '')
          || (blob.type === 'application/pdf' ? 'comprovante_compartilhado.pdf' : 'comprovante_compartilhado.jpg');
        const fileType = (meta && meta.fileType) || blob.type || 'application/octet-stream';
        file = new File([blob], fileName, { type: fileType, lastModified: Date.now() });
      }
    }

    await cache.delete(metaKey);
    await cache.delete(fileKey);

    if (file || (meta && (meta.text || meta.title || meta.url))) {
      state.comprovanteCompartilhadoPendente = { file, meta: meta || {} };
      return true;
    }
  } catch (_) {}

  return false;
}

window.addEventListener('DOMContentLoaded', async () => {
  const hdrEl = document.getElementById('appHeader');
  const qNavEl = document.getElementById('topQuickNav');
  if (hdrEl && qNavEl && typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      qNavEl.classList.toggle('hidden', hdrEl.classList.contains('hidden'));
      atualizarOffsetMenuFixo_();
    }).observe(hdrEl, { attributes: true, attributeFilter: ['class'] });
  }
  if (hdrEl && typeof ResizeObserver === 'function') {
    new ResizeObserver(() => atualizarOffsetMenuFixo_()).observe(hdrEl);
  }
  window.addEventListener('resize', atualizarOffsetMenuFixo_, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(atualizarOffsetMenuFixo_, 120), { passive: true });

  const track = document.getElementById('boloesCarouselTrack');
  if (track) {
    track.addEventListener('scroll', sincronizarDotsCarrossel, { passive: true });
  }

  let usuarioSalvo = null;
  let pendenciaSalva = null;

  try {
    const saved = localStorage.getItem('bolao_ameba_user');
    if (saved) usuarioSalvo = JSON.parse(saved);
  } catch (_) {
    localStorage.removeItem('bolao_ameba_user');
  }

  try {
    const savedPending = localStorage.getItem('bolao_ameba_pending_invite');
    if (savedPending) pendenciaSalva = JSON.parse(savedPending);
  } catch (_) {
    localStorage.removeItem('bolao_ameba_pending_invite');
  }

  try {
    state.sessionToken = String(localStorage.getItem('bolao_ameba_session_token') || '');
  } catch (_) {
    state.sessionToken = '';
  }

  if (usuarioSalvo && !state.sessionToken) {
    localStorage.removeItem('bolao_ameba_user');
    usuarioSalvo = null;
  }

  state.user = usuarioSalvo;
  if (usuarioSalvo) {
    state.bolaoId = String(usuarioSalvo.bolao_id || '');
  }

  await carregarComprovanteCompartilhadoDoCache_();

  const params = new URLSearchParams(window.location.search || '');
  const codigoConvite = String(params.get('convite') || '').trim();

  if (codigoConvite && typeof iniciarFluxoConvite === 'function') {
    await iniciarFluxoConvite(codigoConvite);
    return;
  }

  if (usuarioSalvo && pendenciaSalva && pendenciaSalva.bolao_id) {
    state.convitePendente = pendenciaSalva;
    state.bolaoId = String(pendenciaSalva.bolao_anterior_id || state.bolaoId || pendenciaSalva.bolao_id || '');
    if (typeof exibirTelaPendente === 'function') exibirTelaPendente();
    if (typeof verificarAprovacaoPendente === 'function') await verificarAprovacaoPendente(true);
    return;
  }

  if (usuarioSalvo) {
    try {
      const meusBoloes = await apiPost({ action: 'getMeusBoloes', id_usuario: usuarioSalvo.id_usuario });
      if (!meusBoloes || meusBoloes.success !== true || !Array.isArray(meusBoloes.boloes)) {
        throw new Error((meusBoloes && meusBoloes.message) || 'Não foi possível restaurar seus bolões.');
      }
      state.boloes = meusBoloes.boloes;
      state.user = { ...state.user, ...(meusBoloes.user || {}) };
      const aprovados = state.boloes.filter(b => String(b.status_membro || '').toUpperCase() === 'APROVADO');
      const salvoValido = aprovados.some(b => String(b.bolao_id || '') === String(state.bolaoId || ''));
      if (!salvoValido) {
        const primeiroAtivo = aprovados.find(b => String(b.status || '').toUpperCase() === 'ATIVO');
        state.bolaoId = String((primeiroAtivo || aprovados[0] || {}).bolao_id || '');
      }
      state.user.bolao_id = state.bolaoId;
      localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));
      entrarNoApp();
    } catch (err) {
      localStorage.removeItem('bolao_ameba_user');
      localStorage.removeItem('bolao_ameba_session_token');
      state.user = null;
      state.sessionToken = '';
      state.bolaoId = '';
      document.getElementById('loginSection').classList.remove('hidden');
      showMsg('loginFeedback', escapeHtml(err.message || 'Sua sessão expirou. Entre novamente.'), 'warn');
    }
    return;
  }

  document.getElementById('loginSection').classList.remove('hidden');
  if (state.comprovanteCompartilhadoPendente) {
    showMsg('loginFeedback', '📎 Comprovante recebido! Entre na sua conta para lê-lo automaticamente.', 'ok');
  }
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const dezenaModal = document.getElementById('dezenaPickerModal');
    if (dezenaModal && !dezenaModal.classList.contains('hidden')) {
      if (typeof fecharSeletorDezena === 'function') fecharSeletorDezena();
      return;
    }
    fecharMenuLateral();
    fecharInfoModal();
    fecharModalSolicitarBolao();
    if (typeof fecharModalCriarBolao === 'function') fecharModalCriarBolao();
    if (typeof fecharModalAdicionarMembro === 'function') fecharModalAdicionarMembro();
    if (typeof fecharModalPagamentosRodada === 'function') fecharModalPagamentosRodada();
    if (typeof fecharModalEditarResultado === 'function') fecharModalEditarResultado();
    if (typeof fecharModalEditarRodada === 'function') fecharModalEditarRodada();
    if (typeof fecharModalEditarPagamento === 'function') fecharModalEditarPagamento();
  if (typeof fecharModalRepetirConcurso === 'function') fecharModalRepetirConcurso();
    if (typeof fecharModalEditarDeposito === 'function') fecharModalEditarDeposito();
    if (typeof fecharModalRepetirConcurso === 'function') fecharModalRepetirConcurso();
    if (typeof fecharCameraAoVivo === 'function') fecharCameraAoVivo();
  }
});

async function fazerLogin() {
  const telefone = document.getElementById('loginTelefone').value.trim();
  const senha = document.getElementById('loginSenha').value.trim();
  if (!telefone || !senha) {
    showMsg('loginFeedback', 'Informe telefone e senha.', 'err');
    return;
  }

  const btn = document.getElementById('btnLogin');
  btn.disabled = true;
  btn.textContent = 'Entrando...';
  document.getElementById('loginFeedback').innerHTML = '';

  try {
    const res = await apiPost({ action: 'login', telefone, senha });
    if (!res.success) {
      showMsg('loginFeedback', res.message || 'Falha no login.', 'err');
    } else {
      state.sessionToken = String(res.session_token || '');
      if (!state.sessionToken) throw new Error('Token de sessão ausente. Atualize o GAS.');
      localStorage.setItem('bolao_ameba_session_token', state.sessionToken);
      state.bolaoId = String(res.bolao_id || (res.bolaoAtual && res.bolaoAtual.bolao_id) || '');
      state.boloes = Array.isArray(res.boloes) ? res.boloes : [];
      state.user = {
        ...res.user,
        bolao_id: state.bolaoId || (res.user && res.user.bolao_id) || ''
      };
      state.configPix = res.configPix || state.configPix;
      localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));
      entrarNoApp();
    }
  } catch (err) {
    showMsg('loginFeedback', err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar';
  }
}

function fazerLogout() {
  fecharMenuLateral();
  if (typeof encerrarTour === 'function') encerrarTour();
  if (typeof fecharSeletorDezena === 'function') fecharSeletorDezena();
  if (typeof fecharCameraAoVivo === 'function') fecharCameraAoVivo();
  if (typeof fecharModalCriarBolao === 'function') fecharModalCriarBolao();
  if (typeof fecharModalAdicionarMembro === 'function') fecharModalAdicionarMembro();
  if (typeof fecharModalPagamentosRodada === 'function') fecharModalPagamentosRodada();
  if (typeof fecharModalEditarResultado === 'function') fecharModalEditarResultado();
  if (typeof fecharModalEditarRodada === 'function') fecharModalEditarRodada();
  if (typeof fecharModalEditarPagamento === 'function') fecharModalEditarPagamento();
  ocultarOverlayTrocaBolao();
  fecharInfoModal();
  fecharModalSolicitarBolao();

  localStorage.removeItem('bolao_ameba_user');
  localStorage.removeItem('bolao_ameba_pending_invite');
  localStorage.removeItem('bolao_ameba_session_token');
  state.user = null;
  state.sessionToken = '';
  state.bolaoId = '';
  state.boloes = [];
  state.boloesAdmin = [];
  state.membrosPorBolao = {};
  state.creditos = [];
  state.comprovantes = [];
  state.historicoDepositos = [];
  state.filtroUsuarioDepositosAdmin = '';
  state.comprovanteCompartilhadoPendente = null;
  state.meuCreditoDisponivel = 0;
  state.ocrPixPendente = null;
  state.dashboardCarregado = false;
  state.pushSincronizado = false;
  state.pushBannerDispensado = false;
  state.pushAutoTentado = false;
  state.convitePendente = null;

  document.getElementById('cardAdminRodada')?.classList.add('hidden');
  document.getElementById('appHeader')?.classList.add('hidden');
  document.getElementById('topQuickNav')?.classList.add('hidden');
  document.getElementById('mainApp')?.classList.add('hidden');
  document.getElementById('inviteSection')?.classList.add('hidden');
  document.getElementById('pendingSection')?.classList.add('hidden');
  document.getElementById('loginSection')?.classList.remove('hidden');
}

function entrarNoApp() {
  if (!state.user || !state.sessionToken) {
    fazerLogout();
    return;
  }

  const aprovados = (state.boloes || []).filter(b => String(b.status_membro || '').toUpperCase() === 'APROVADO');
  const bolaoSelecionadoValido = aprovados.some(b => String(b.bolao_id || '') === String(state.bolaoId || ''));
  if (!bolaoSelecionadoValido && aprovados.length) {
    const primeiroAtivo = aprovados.find(b => String(b.status || '').toUpperCase() === 'ATIVO');
    state.bolaoId = String((primeiroAtivo || aprovados[0]).bolao_id || '');
  }

  if (!state.bolaoId && state.boloes.length && state.boloes.some(b => String(b.status_membro || '').toUpperCase() === 'PENDENTE')) {
    const pend = state.boloes.find(b => String(b.status_membro || '').toUpperCase() === 'PENDENTE');
    state.convitePendente = state.convitePendente || {
      bolao_id: pend.bolao_id,
      nome: pend.nome,
      cor_tema: pend.cor_tema,
      status_membro: 'PENDENTE',
      bolao_anterior_id: ''
    };
    if (typeof exibirTelaPendente === 'function') exibirTelaPendente();
    return;
  }

  const bolao = obterBolaoAtivoLocal();
  state.user.bolao_id = state.bolaoId;
  state.user.perfil = (usuarioEhSuperAdmin() || String(bolao && bolao.papel || '').toLowerCase() === 'admin_bolao') ? 'admin' : 'user';
  localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));

  document.getElementById('loginSection').classList.add('hidden');
  document.getElementById('inviteSection').classList.add('hidden');
  document.getElementById('pendingSection').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('topQuickNav')?.classList.remove('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  atualizarOffsetMenuFixo_();

  document.getElementById('userNameTop').textContent = state.user.nome;
  atualizarBadgesEPermissoes();
  atualizarIdentidadeBolao();

  garantirPushSempreAtivo();

  // Se veio do compartilhamento do banco, vai direto para Pagar; senão abre no carrossel inicial
  if (state.comprovanteCompartilhadoPendente && state.bolaoId) {
    trocarAba('tabPagar');
  } else {
    trocarAba('tabInicio');
  }
  if (state.bolaoId) {
    carregarDashboard();
  }
}

function trocarAba(tabId, btnEl) {
  if (tabId === 'tabJogos') {
    tabId = 'tabJogosRodadas';
    if (typeof trocarVisaoJogosRodadas === 'function') trocarVisaoJogosRodadas('jogos');
  } else if (tabId === 'tabRodadas') {
    tabId = 'tabJogosRodadas';
    if (typeof trocarVisaoJogosRodadas === 'function') trocarVisaoJogosRodadas('rodadas');
  }

  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.drawer-nav-btn').forEach(b => b.classList.remove('active'));

  const targetTab = document.getElementById(tabId);
  if (targetTab) targetTab.classList.remove('hidden');

  const activeBtn = btnEl || document.querySelector(`.drawer-nav-btn[data-tab="${tabId}"]`);
  if (activeBtn) activeBtn.classList.add('active');

  state.abaAtual = tabId;
  atualizarVisibilidadeTopoPorAba(tabId);

  if (tabId === 'tabInicio') {
    centralizarCardAtivoCarrossel();
  } else if (tabId === 'tabCadastro' && typeof renderMeusBoloesPerfil === 'function') {
    renderMeusBoloesPerfil();
  } else if (tabId === 'tabAdmin' && usuarioEhAdminNoBolao() && typeof carregarPainelFase4 === 'function') {
    carregarPainelFase4();
  }

  if (!window.tourState || !window.tourState.ativo) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

let _dashboardEmAndamentoPromise = null;

async function carregarDashboard(opcoes) {
  if (!state.bolaoId) return;
  const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};

  // Evita disparar 2+ requisições getDashboard simultâneas (causava lentidão e erro)
  if (_dashboardEmAndamentoPromise && !opts.forcarNova) {
    return _dashboardEmAndamentoPromise;
  }

  const bolaoIdRequisitado = String(state.bolaoId || '');
  const executar = async () => {
    try {
      const res = await apiPost({ action: 'getDashboard', bolao_id: bolaoIdRequisitado });
      // Se o usuário trocou de bolão enquanto aguardava resposta antiga, ignora resposta obsoleta
      if (String(state.bolaoId || '') !== bolaoIdRequisitado) return;

      if (!res.success) {
        if (res.code === 'UNAUTHORIZED') {
          const mensagem = res.message || 'Sua sessão expirou. Entre novamente.';
          fazerLogout();
          showMsg('loginFeedback', escapeHtml(mensagem), 'warn');
        }
        return;
      }

      state.dashboardCarregado = true;
      state.usuarios = res.usuarios || [];
      state.rodadas = res.rodadas || [];
      state.participacoes = res.participacoes || [];
      state.resultados = res.resultados || [];
      state.devedoresAtuais = res.devedoresAtuais || [];
      state.rankingHistorico = res.rankingHistorico || [];
      state.creditos = Array.isArray(res.creditos) ? res.creditos : [];
      state.comprovantes = Array.isArray(res.comprovantes) ? res.comprovantes : [];
      state.historicoDepositos = Array.isArray(res.historicoDepositos) ? res.historicoDepositos : [];
      state.onesignalOrigemChave = String(res.onesignal_origem_chave || '');
      if (res.meuCreditoDisponivel !== undefined && res.meuCreditoDisponivel !== null) {
        state.meuCreditoDisponivel = Number(res.meuCreditoDisponivel) || 0;
      } else {
        const uidAtual = String(state.user && state.user.id_usuario || '').trim();
        state.meuCreditoDisponivel = Number(
          state.creditos
            .filter(c => String(c.id_usuario || '').trim() === uidAtual)
            .reduce((acc, c) => acc + (Number(c.valor_disponivel) || 0), 0)
            .toFixed(2)
        );
      }
      state.configPix = res.configPix || state.configPix;
      if (Array.isArray(res.boloes) && res.boloes.length > 0) {
        state.boloes = res.boloes;
      }
      if (res.bolaoAtual && res.bolaoAtual.bolao_id) {
        const bItem = (state.boloes || []).find(b => String(b.bolao_id) === String(res.bolaoAtual.bolao_id));
        if (bItem) {
          if (res.bolaoAtual.valor_cota_fixa !== undefined) bItem.valor_cota_fixa = res.bolaoAtual.valor_cota_fixa;
          if (res.bolaoAtual.valor_jogo_base !== undefined) bItem.valor_jogo_base = res.bolaoAtual.valor_jogo_base;
          if (res.bolaoAtual.concurso_alvo !== undefined) bItem.concurso_alvo = res.bolaoAtual.concurso_alvo;
          if (res.bolaoAtual.data_criacao !== undefined) bItem.data_criacao = res.bolaoAtual.data_criacao;
          if (res.bolaoAtual.minha_cota !== undefined) bItem.minha_cota = res.bolaoAtual.minha_cota;
        }
      }

      const eu = state.usuarios.find(u => u.id_usuario === state.user.id_usuario);
      if (eu) {
        state.user.nome_comprovante = eu.nome_comprovante || eu.nome;
        localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));
      }

      atualizarBadgesEPermissoes();
      atualizarIdentidadeBolao();
      atualizarVisibilidadeTopoPorAba(state.abaAtual);
      aplicarConfigPixNaInterface();

      if (typeof renderUltimoResultado === 'function') renderUltimoResultado();
      if (typeof renderMinhasPendencias === 'function') renderMinhasPendencias();
      if (typeof renderMeusDepositos === 'function') renderMeusDepositos();
      if (typeof renderMeusCreditos === 'function') renderMeusCreditos();
      if (typeof renderJogosPorConcurso === 'function') renderJogosPorConcurso();
      if (typeof renderRodadas === 'function') renderRodadas();
      if (typeof popularFiltroMesesResumo === 'function') popularFiltroMesesResumo();
      if (typeof renderResumoMensal === 'function') renderResumoMensal();
      if (typeof renderRankings === 'function') renderRankings();
      if (typeof renderMeusBoloesPerfil === 'function') renderMeusBoloesPerfil();
      if (typeof renderMinhasTransferencias === 'function') renderMinhasTransferencias();
      if (typeof renderCadastroUsuarios === 'function') renderCadastroUsuarios();

      if (usuarioEhAdminNoBolao()) {
        if (typeof renderAdminFormRodada === 'function') renderAdminFormRodada();
        if (typeof atualizarStatusCardOneSignalAdmin === 'function') atualizarStatusCardOneSignalAdmin();
        if (!opts.pularPainelAdmin && state.abaAtual === 'tabAdmin' && typeof carregarPainelFase4 === 'function') {
          carregarPainelFase4();
        }
      }

      if (state.comprovanteCompartilhadoPendente && typeof consumirComprovanteCompartilhadoPendente_ === 'function') {
        setTimeout(() => consumirComprovanteCompartilhadoPendente_(), 80);
      }
    } catch (err) {
      if (!opts.silencioso) {
        alert('Erro ao carregar dados: ' + (err && err.message ? err.message : String(err)));
      }
    } finally {
      _dashboardEmAndamentoPromise = null;
    }
  };

  _dashboardEmAndamentoPromise = executar();
  return _dashboardEmAndamentoPromise;
}

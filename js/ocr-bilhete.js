// =========================================================================
// OCR DE BILHETE CAIXA v7 — BILHETE FÍSICO + LOTERIAS ONLINE CAIXA (PDF DIGITAL/VETORIAL/PRINT)
// RISCO DIAGONAL DOS ZEROS (Ø -> 0), FOTO, CÂMERA AO VIVO E PDF
// =========================================================================
function acionarCameraBilhete() {
  const inp = document.getElementById('inputCameraBilhete');
  if (!inp) return;
  inp.value = '';
  inp.click();
}

function acionarGaleriaBilhete() {
  const inp = document.getElementById('inputGaleriaBilhete');
  if (!inp) return;
  inp.value = '';
  inp.click();
}

async function abrirCameraAoVivo() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    acionarCameraBilhete();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        advanced: [{ focusMode: 'continuous' }]
      },
      audio: false
    });
    state.cameraStream = stream;
    const video = document.getElementById('cameraLiveVideo');
    video.srcObject = stream;
    document.getElementById('cameraLiveModal').classList.remove('hidden');
  } catch (_) {
    acionarCameraBilhete();
  }
}

function fecharCameraAoVivo() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach(t => t.stop());
    state.cameraStream = null;
  }
  const video = document.getElementById('cameraLiveVideo');
  if (video) video.srcObject = null;
  const modal = document.getElementById('cameraLiveModal');
  if (modal) modal.classList.add('hidden');
}

async function capturarFrameCamera() {
  const video = document.getElementById('cameraLiveVideo');
  if (!video || !video.videoWidth) return;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const sx = Math.round(vw * 0.04);
  const sy = Math.round(vh * 0.04);
  const sw = Math.round(vw * 0.92);
  const sh = Math.round(vh * 0.92);

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);

  fecharCameraAoVivo();
  await executarOcrBilheteDeFonte(canvas);
}

async function lerFotoBilhete(event) {
  const files = Array.from((event && event.target && event.target.files) || []);
  if (files.length === 0) return;

  for (let i = 0; i < files.length; i++) {
    await executarOcrBilheteDeFonte(files[i], {
      indice: i + 1,
      totalLote: files.length
    });
  }
}

function renderizarBarraFotosOCR_() {
  const wrap = document.getElementById('bilheteOcrFotosWrap');
  if (!wrap) return;
  const qtdFotos = Number(state.ocrFotosLidas || 0);
  if (qtdFotos <= 0) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  const totalJogos = typeof extrairJogosDoBuilder === 'function'
    ? extrairJogosDoBuilder('novo').jogosValidos.length
    : 0;
  const infoValor = state.ocrValorAcumulado > 0
    ? ` • Soma bilhetes: <strong>${formatBRL(state.ocrValorAcumulado)}</strong>`
    : '';

  wrap.innerHTML = `
    <span>📸 <strong>${qtdFotos}</strong> foto(s)/arquivo(s) lido(s) nesta rodada (${totalJogos} jogo(s)${infoValor})</span>
    <button type="button" class="btn-secondary icon-action-btn" onclick="limparFotosOcrRodada()">Limpar leitura</button>
  `;
  wrap.classList.remove('hidden');
}

function limparFotosOcrRodada() {
  state.ocrFotosLidas = 0;
  state.ocrValorAcumulado = 0;
  state.ocrLogsAcumulados = [];
  renderizarBarraFotosOCR_();

  const chips = document.getElementById('bilheteOcrResumo');
  if (chips) {
    chips.innerHTML = '';
    chips.classList.add('hidden');
  }
  const fb = document.getElementById('bilheteOcrFeedback');
  if (fb) fb.innerHTML = '';
  document.getElementById('detalhesBilheteBruto')?.classList.add('hidden');
  const pre = document.getElementById('textoBilheteBruto');
  if (pre) pre.textContent = '';
}

// =========================================================================
// PRÉ-PROCESSAMENTO DE IMAGEM (MARCA D'ÁGUA AZUL, BINARIZAÇÃO ADAPTATIVA,
// DETECÇÃO DE TRACEJADOS E LIMPEZA DO RISCO DIAGONAL DOS ZEROS)
// =========================================================================
async function extrairTextoOuCanvasDePDFBilhete(file) {
  if (!window.pdfjsLib) {
    throw new Error('Biblioteca PDF.js não carregada.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let textoPdf = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let ultimaY = null;
    let linha = [];
    content.items.forEach(item => {
      const y = item.transform ? Math.round(item.transform[5]) : null;
      if (ultimaY !== null && y !== null && Math.abs(y - ultimaY) > 4) {
        textoPdf += linha.join(' ') + '\n';
        linha = [];
      }
      linha.push(item.str);
      ultimaY = y;
    });
    if (linha.length) textoPdf += linha.join(' ') + '\n';
  }

  const parsedTexto = parsearBilheteCaixaLocal(textoPdf);
  if (parsedTexto.jogos.length > 0) {
    return { modo: 'texto', texto: textoPdf, parsed: parsedTexto };
  }

  // Renderiza todas as páginas em resolução nítida (segura para iOS Safari / Android)
  const paginas = [];
  const maxPxCanvas = 11000000;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vpBase = page.getViewport({ scale: 1 });
    let scale = Math.min(3.0, Math.max(2.4, 2350 / Math.max(1, vpBase.width)));
    const estPx = (vpBase.width * scale) * (vpBase.height * scale);
    if (estPx > maxPxCanvas) {
      scale = scale * Math.sqrt(maxPxCanvas / estPx);
    }
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    paginas.push(canvas);
  }

  return { modo: 'paginas', paginas, canvas: paginas[0] || null };
}

function carregarImagemEmCanvasBase(fonte) {
  return new Promise((resolve, reject) => {
    const montar = (imgSource, w, h) => {
      const targetMinW = 1350;
      const targetMaxW = 1800;
      let escala = 1;
      if (w > targetMaxW) escala = targetMaxW / w;
      else if (w < targetMinW && w > 0) escala = Math.min(3.8, targetMinW / w);

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * escala);
      canvas.height = Math.round(h * escala);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imgSource, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };

    if (fonte instanceof HTMLCanvasElement) {
      montar(fonte, fonte.width, fonte.height);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => montar(img, img.width, img.height);
      img.onerror = () => reject(new Error('Não foi possível abrir a imagem do bilhete.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
    reader.readAsDataURL(fonte);
  });
}

// Extrai mapa de cinza priorizando canal azul (apaga marca d'água azul "loterias CAIXA")
function extrairCinzaSemMarcaAzul(baseCanvas) {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const ctx = baseCanvas.getContext('2d', { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, w, h).data;
  const total = w * h;
  const gray = new Uint8Array(total);
  for (let i = 0, p = 0; p < total; i += 4, p++) {
    const v = 0.15 * d[i + 1] + 0.85 * d[i + 2];
    gray[p] = v < 0 ? 0 : (v > 255 ? 255 : v);
  }
  return { gray, w, h };
}

// Binarização adaptativa local (Integral Image / Bradley): retorna Uint8Array (1 = tinta preta, 0 = fundo branco)
function binarizarBradley(gray, w, h, fatorT = 0.88) {
  const total = w * h;
  const integral = new Float64Array(total);
  for (let y = 0; y < h; y++) {
    let somaLinha = 0;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      somaLinha += gray[rowOff + x];
      integral[rowOff + x] = y === 0 ? somaLinha : (integral[(y - 1) * w + x] + somaLinha);
    }
  }

  const raio = Math.max(14, Math.floor(w / 26));
  const bw = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - raio);
    const y2 = Math.min(h - 1, y + raio);
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - raio);
      const x2 = Math.min(w - 1, x + raio);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      let sum = integral[y2 * w + x2];
      if (y1 > 0) sum -= integral[(y1 - 1) * w + x2];
      if (x1 > 0) sum -= integral[y2 * w + (x1 - 1)];
      if (y1 > 0 && x1 > 0) sum += integral[(y1 - 1) * w + (x1 - 1)];

      const idx = y * w + x;
      bw[idx] = (gray[idx] * count) < (sum * fatorT) ? 1 : 0;
    }
  }
  return bw;
}

// Detecta os limites horizontais do papel branco do bilhete (evita fundo escuro da mesa)
function detectarLimitesPapelX(gray, w, h) {
  const yIni = Math.floor(h * 0.2);
  const yFim = Math.floor(h * 0.8);
  const passoY = Math.max(1, Math.floor((yFim - yIni) / 60));
  const colMed = new Float32Array(w);
  const amostras = [];

  for (let x = 0; x < w; x++) {
    let soma = 0;
    let cnt = 0;
    for (let y = yIni; y < yFim; y += passoY) {
      soma += gray[y * w + x];
      cnt++;
    }
    const med = cnt > 0 ? soma / cnt : 0;
    colMed[x] = med;
    if (x % 4 === 0) amostras.push(med);
  }

  amostras.sort((a, b) => a - b);
  const p70 = amostras[Math.floor(amostras.length * 0.7)] || 160;
  const limiar = p70 * 0.65;

  let px0 = 0;
  let px1 = w - 1;
  for (let x = 0; x < w; x++) {
    if (colMed[x] >= limiar) { px0 = x; break; }
  }
  for (let x = w - 1; x >= 0; x--) {
    if (colMed[x] >= limiar) { px1 = x; break; }
  }
  if (px1 - px0 < w * 0.4) {
    return { px0: 0, px1: w - 1 };
  }
  return { px0, px1 };
}

// Detecta as linhas tracejadas horizontais que separam cada jogo no bilhete da Caixa
function detectarLinhasTracejadasBilhete(bw, w, h, px0, px1) {
  const pw = px1 - px0 + 1;
  const dx0 = px0 + Math.floor(pw * 0.10);
  const dx1 = px1 - Math.floor(pw * 0.10);
  const dw = dx1 - dx0 + 1;
  if (dw < 60) return [];

  const yMin = Math.floor(h * 0.12);
  const yMax = Math.floor(h * 0.85);
  const rowInk = new Float32Array(h);
  const transitions = new Int32Array(h);

  for (let y = yMin; y < yMax; y++) {
    const off = y * w;
    let ink = 0;
    let tr = 0;
    let prev = bw[off + dx0];
    if (prev) ink++;
    for (let x = dx0 + 1; x <= dx1; x++) {
      const cur = bw[off + x];
      if (cur) ink++;
      if (!prev && cur) tr++;
      prev = cur;
    }
    rowInk[y] = ink / dw;
    transitions[y] = tr;
  }

  // Agrupa linhas contíguas com tinta
  const bands = [];
  let emBanda = false;
  let sy = 0;
  for (let y = yMin; y < yMax; y++) {
    if (rowInk[y] > 0.038) {
      if (!emBanda) {
        emBanda = true;
        sy = y;
      }
    } else if (emBanda) {
      bands.push({ y1: sy, y2: y - 1 });
      emBanda = false;
    }
  }
  if (emBanda) bands.push({ y1: sy, y2: yMax - 1 });

  const tracejadas = [];
  for (const b of bands) {
    const bh = b.y2 - b.y1 + 1;
    if (bh < 2 || bh > h * 0.020) continue;

    let maxTr = 0;
    let maxInk = 0;
    for (let y = b.y1; y <= b.y2; y++) {
      if (transitions[y] > maxTr) maxTr = transitions[y];
      if (rowInk[y] > maxInk) maxInk = rowInk[y];
    }

    let firstX = -1;
    let lastX = -1;
    for (let x = dx0; x <= dx1; x++) {
      let has = false;
      for (let y = b.y1; y <= b.y2; y++) {
        if (bw[y * w + x]) { has = true; break; }
      }
      if (has) {
        if (firstX < 0) firstX = x;
        lastX = x;
      }
    }

    const span = firstX >= 0 ? (lastX - firstX + 1) / dw : 0;
    if (span >= 0.45 && maxTr >= 12 && maxInk >= 0.10 && maxInk <= 0.85) {
      tracejadas.push({ y1: b.y1, y2: b.y2, x1: firstX, x2: lastX });
    }
  }

  return tracejadas;
}

// Identifica se um caractere binarizado é um zero com risco diagonal (Ø da impressora Caixa)
function ehZeroCortadoCaixa(bw, w, bx1, by1, bx2, by2) {
  const chW = bx2 - bx1 + 1;
  const chH = by2 - by1 + 1;
  if (chH < 14 || chW < 8 || chH > 180 || chW > 180) return false;

  const aspect = chW / chH;
  if (aspect < 0.34 || aspect > 1.35) return false;

  const mediaRegiao = (rx1, ry1, rx2, ry2) => {
    const xA = Math.max(bx1, rx1);
    const xB = Math.min(bx2, rx2);
    const yA = Math.max(by1, ry1);
    const yB = Math.min(by2, ry2);
    if (xB < xA || yB < yA) return 0;
    let soma = 0;
    let cnt = 0;
    for (let y = yA; y <= yB; y++) {
      const off = y * w;
      for (let x = xA; x <= xB; x++) {
        soma += bw[off + x];
        cnt++;
      }
    }
    return cnt > 0 ? soma / cnt : 0;
  };

  const fTop = Math.max(2, Math.floor(chH / 6));
  const fSide = Math.max(2, Math.floor(chW / 5));

  const topInk = mediaRegiao(bx1, by1, bx2, by1 + fTop - 1);
  const botInk = mediaRegiao(bx1, by2 - fTop + 1, bx2, by2);
  const leftInk = mediaRegiao(bx1, by1, bx1 + fSide - 1, by2);
  const rightInk = mediaRegiao(bx2 - fSide + 1, by1, bx2, by2);

  if (leftInk < 0.50 || rightInk < 0.50 || topInk < 0.28 || botInk < 0.32) return false;

  // Verifica ausência de "cintura" no meio (o dígito 8 estreita no meio; o 0 tem paredes retas)
  const midY1 = by1 + Math.floor(chH * 0.40);
  const midY2 = by1 + Math.floor(chH * 0.60);
  const midL = mediaRegiao(bx1, midY1, bx1 + fSide - 1, midY2);
  const midR = mediaRegiao(bx2 - fSide + 1, midY1, bx2, midY2);
  if (midL < 0.56 || midR < 0.56) return false;

  // Verifica presença da barra diagonal "/" no miolo (quadrantes NE + SW >> NW + SE)
  const iy1 = by1 + Math.floor(chH * 0.22);
  const iy2 = by1 + Math.floor(chH * 0.78);
  const ix1 = bx1 + Math.floor(chW * 0.22);
  const ix2 = bx1 + Math.floor(chW * 0.78);
  const imY = Math.floor((iy1 + iy2) / 2);
  const imX = Math.floor((ix1 + ix2) / 2);

  const qNW = mediaRegiao(ix1, iy1, imX, imY);
  const qNE = mediaRegiao(imX + 1, iy1, ix2, imY);
  const qSW = mediaRegiao(ix1, imY + 1, imX, iy2);
  const qSE = mediaRegiao(imX + 1, imY + 1, ix2, iy2);

  const cY1 = iy1 + Math.floor((iy2 - iy1) * 0.25);
  const cY2 = iy1 + Math.floor((iy2 - iy1) * 0.75);
  const cX1 = ix1 + Math.floor((ix2 - ix1) * 0.25);
  const cX2 = ix1 + Math.floor((ix2 - ix1) * 0.75);
  const ctr = mediaRegiao(cX1, cY1, cX2, cY2);

  const slash = (qNE + qSW) - (qNW + qSE);
  return ctr >= 0.22 && slash >= 0.35;
}

// Localiza todos os componentes conectados em uma região recortada, apaga o risco interno
// de todos os zeros cortados (Ø -> 0 limpo) e opcionalmente limpa pequenos ruídos
function limparZerosCortadosERuido(bw, w, h, removerRuido = true) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let zerosLimpos = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const startIdx = y * w + x;
      if (!bw[startIdx] || visited[startIdx]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      visited[startIdx] = 1;

      let bx1 = x, bx2 = x, by1 = y, by2 = y;

      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % w;
        const cy = (idx - cx) / w;
        if (cx < bx1) bx1 = cx;
        if (cx > bx2) bx2 = cx;
        if (cy < by1) by1 = cy;
        if (cy > by2) by2 = cy;

        if (cx > 0) {
          const n = idx - 1;
          if (bw[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
        }
        if (cx + 1 < w) {
          const n = idx + 1;
          if (bw[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
        }
        if (cy > 0) {
          const n = idx - w;
          if (bw[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
        }
        if (cy + 1 < h) {
          const n = idx + w;
          if (bw[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
        }
      }

      const area = tail;
      const chW = bx2 - bx1 + 1;
      const chH = by2 - by1 + 1;

      if (removerRuido && (area < 12 || (chH < 8 && chW < 8))) {
        for (let k = 0; k < tail; k++) bw[queue[k]] = 0;
        continue;
      }

      if (ehZeroCortadoCaixa(bw, w, bx1, by1, bx2, by2)) {
        const padY = Math.max(2, Math.round(chH * 0.22));
        const padX = Math.max(2, Math.round(chW * 0.24));
        for (let ry = by1 + padY; ry <= by2 - padY; ry++) {
          const off = ry * w;
          for (let rx = bx1 + padX; rx <= bx2 - padX; rx++) {
            bw[off + rx] = 0;
          }
        }
        zerosLimpos++;
      }
    }
  }

  return zerosLimpos;
}

// Recorta uma faixa de `bw` global, limpa zeros cortados e retorna um canvas com margem branca
function montarCanvasRecorteLimpo(bwGlobal, wGlobal, hGlobal, rx1, ry1, rx2, ry2, removerRuido = true) {
  const x1 = Math.max(0, Math.floor(rx1));
  const y1 = Math.max(0, Math.floor(ry1));
  const x2 = Math.min(wGlobal - 1, Math.ceil(rx2));
  const y2 = Math.min(hGlobal - 1, Math.ceil(ry2));
  const cw = Math.max(1, x2 - x1 + 1);
  const ch = Math.max(1, y2 - y1 + 1);

  const subBw = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const srcOff = (y1 + y) * wGlobal + x1;
    const dstOff = y * cw;
    for (let x = 0; x < cw; x++) {
      subBw[dstOff + x] = bwGlobal[srcOff + x];
    }
  }

  const zerosLimpos = limparZerosCortadosERuido(subBw, cw, ch, removerRuido);

  const pad = 24;
  const out = document.createElement('canvas');
  out.width = cw + pad * 2;
  out.height = ch + pad * 2;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);

  const imgData = ctx.createImageData(cw, ch);
  const d = imgData.data;
  for (let i = 0, p = 0; p < subBw.length; i += 4, p++) {
    const v = subBw[p] ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(imgData, pad, pad);

  return { canvas: out, zerosLimpos };
}

function gerarCanvasContrasteSuaveRecorte(baseCanvas, rx1, ry1, rx2, ry2) {
  const x1 = Math.max(0, Math.floor(rx1));
  const y1 = Math.max(0, Math.floor(ry1));
  const cw = Math.max(1, Math.min(baseCanvas.width - x1, Math.ceil(rx2) - x1 + 1));
  const ch = Math.max(1, Math.min(baseCanvas.height - y1, Math.ceil(ry2) - y1 + 1));

  const pad = 24;
  const out = document.createElement('canvas');
  out.width = cw + pad * 2;
  out.height = ch + pad * 2;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(baseCanvas, x1, y1, cw, ch, pad, pad, cw, ch);

  const imgData = ctx.getImageData(pad, pad, cw, ch);
  const d = imgData.data;
  const contrast = 1.85;
  const intercept = 128 * (1 - contrast);
  for (let i = 0; i < d.length; i += 4) {
    let v = (0.15 * d[i + 1] + 0.85 * d[i + 2]) * contrast + intercept;
    v = v < 0 ? 0 : (v > 255 ? 255 : v);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(imgData, pad, pad);
  return out;
}

// =========================================================================
// PARSERS DE TEXTO DO BILHETE CAIXA
// =========================================================================
function corrigirDigitosTokenBilhete(str) {
  return String(str || '')
    .toUpperCase()
    .replace(/[OQØD@]/g, '0')
    .replace(/[IL|!]/g, '1')
    .replace(/[^0-9]/g, '');
}

function normalizarDataBilheteCaixa(textoBruto) {
  const textoNorm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const meses = {
    JAN: '01',
    FEV: '02', FEB: '02',
    MAR: '03',
    ABR: '04', APR: '04',
    MAI: '05', MAY: '05',
    JUN: '06',
    JUL: '07',
    AGO: '08', AG0: '08', AUG: '08',
    SET: '09', SEP: '09',
    OUT: '10', '0UT': '10', OCT: '10', '0CT': '10',
    NOV: '11', N0V: '11',
    DEZ: '12', DEC: '12'
  };

  const mCaixa = textoNorm.match(
    /\b([0-3OQØDIL|!][0-9OQØDIL|!]|[0-9])\s*[\/.-]?\s*(JAN|FEV|FEB|MAR|ABR|APR|MAI|MAY|JUN|JUL|AG[O0]|AUG|SET|SEP|[O0]UT|[O0]CT|N[O0]V|DEZ|DEC)\s*[\/.-]?\s*([12][0-9OQØDIL|!]{3})\b/
  );
  if (mCaixa) {
    const dia = parseInt(corrigirDigitosTokenBilhete(mCaixa[1]), 10);
    const mes = meses[mCaixa[2]];
    const ano = parseInt(corrigirDigitosTokenBilhete(mCaixa[3]), 10);
    if (dia >= 1 && dia <= 31 && mes && ano >= 2000 && ano <= 2100) {
      return {
        data_bilhete: `${String(dia).padStart(2, '0')}/${mes}/${ano}`,
        data_bilhete_raw: `${String(dia).padStart(2, '0')}${mCaixa[2].replace(/0/g, 'O')}${ano}`
      };
    }
  }

  const mBR = textoNorm.match(/\b(\d{2})[\/.-](\d{2})[\/.-](\d{4})\b/);
  if (mBR) {
    const dia = parseInt(mBR[1], 10);
    const mes = parseInt(mBR[2], 10);
    const ano = parseInt(mBR[3], 10);
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2100) {
      return {
        data_bilhete: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`,
        data_bilhete_raw: mBR[0]
      };
    }
  }

  return { data_bilhete: '', data_bilhete_raw: '' };
}

function extrairConcursosBilheteLocal(textoBruto) {
  const textoNorm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const montarFaixa = (iniRaw, fimRaw) => {
    const ini = parseInt(corrigirDigitosTokenBilhete(iniRaw), 10);
    const fim = parseInt(corrigirDigitosTokenBilhete(fimRaw), 10);
    if (isNaN(ini) || ini < 100 || ini > 99999) return null;
    const fimValido = !isNaN(fim) && fim >= ini && (fim - ini) < 50;
    const fimFinal = fimValido ? fim : ini;
    const concursos = [];
    for (let c = ini; c <= fimFinal; c++) concursos.push(String(c));
    return {
      concursoInicio: String(ini),
      concursoFim: String(fimFinal),
      concursos,
      concursoDisplay: ini === fimFinal ? String(ini) : `${ini} a ${fimFinal}`
    };
  };

  // Ex.: CONC 3087 ATÉ 3090 / CONC. 3087 A 3090 / CONC 3087 - 3090
  const mFaixa = textoNorm.match(
    /C[O0]NC(?:URS[O0])?\.?\s*[:#-]?\s*([0-9OQØDIL|]{3,5})\s*(?:AT[E3C]|A1E|A|-|–|\/)\s*([0-9OQØDIL|]{3,5})/
  );
  if (mFaixa) {
    const res = montarFaixa(mFaixa[1], mFaixa[2]);
    if (res) return res;
  }

  // Fallback quando "ATÉ" sai borrado entre dois concursos de 4 dígitos
  const mConcDoisNums = textoNorm.match(
    /C[O0]NC(?:URS[O0])?\.?\s*[:#-]?\s*([0-9OQØDIL|]{4})\s+[^\n\d]{1,6}\s*([0-9OQØDIL|]{4})/
  );
  if (mConcDoisNums) {
    const res = montarFaixa(mConcDoisNums[1], mConcDoisNums[2]);
    if (res && res.concursos.length > 1) return res;
  }

  const mAte = textoNorm.match(/\b([0-9OQØD]{4})\s+AT[E3C]\s+([0-9OQØD]{4})\b/);
  if (mAte) {
    const res = montarFaixa(mAte[1], mAte[2]);
    if (res) return res;
  }

  const mUnico = textoNorm.match(/C[O0]NC(?:URS[O0])?\.?\s*[:#-]?\s*([0-9OQØDIL|]{3,5})/);
  if (mUnico) {
    const res = montarFaixa(mUnico[1], mUnico[1]);
    if (res) return res;
  }

  return { concursoInicio: '', concursoFim: '', concursos: [], concursoDisplay: '' };
}

function extrairValorTotalBilheteLocal(textoBruto) {
  const linhas = String(textoBruto || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const ehPromo = norm => /\b(BILH|MILH|VALEND|PREMI|ESTIMAD|ACUMULAD|VIRADA)\b/.test(norm);
  const regexMoeda = /(?:R\s*[\$S5]\s*)?([0-9OQØD]{1,3}(?:\.[0-9OQØD]{3})*|[0-9OQØD]+)\s*[,.]\s*([0-9OQØD]{2})\b/g;

  for (let i = linhas.length - 1; i >= 0; i--) {
    const norm = linhas[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (ehPromo(norm)) continue;
    if (!/\b(T[O0]TAL|VAL[O0]R|VLR)\b/.test(norm)) continue;

    regexMoeda.lastIndex = 0;
    let ultimo = null;
    let m;
    while ((m = regexMoeda.exec(norm)) !== null) {
      const inteiro = corrigirDigitosTokenBilhete(m[1].replace(/\./g, ''));
      const centavos = corrigirDigitosTokenBilhete(m[2]);
      const val = parseFloat(`${inteiro}.${centavos}`);
      if (!isNaN(val) && val > 0) ultimo = val;
    }
    if (ultimo !== null) return Number(ultimo.toFixed(2));
  }

  const regexComRS = /R\s*[\$S5]\s*([0-9OQØD]{1,3}(?:\.[0-9OQØD]{3})*|[0-9OQØD]+)\s*[,.]\s*([0-9OQØD]{2})\b/g;
  for (let i = linhas.length - 1; i >= 0; i--) {
    const norm = linhas[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (ehPromo(norm)) continue;

    regexComRS.lastIndex = 0;
    let ultimo = null;
    let m;
    while ((m = regexComRS.exec(norm)) !== null) {
      const inteiro = corrigirDigitosTokenBilhete(m[1].replace(/\./g, ''));
      const centavos = corrigirDigitosTokenBilhete(m[2]);
      const val = parseFloat(`${inteiro}.${centavos}`);
      if (!isNaN(val) && val > 0) ultimo = val;
    }
    if (ultimo !== null) return Number(ultimo.toFixed(2));
  }

  return null;
}

// Extrai as dezenas de UMA única faixa recortada entre duas linhas tracejadas
function extrairDezenasDeFaixaJogo(textoFaixa) {
  const norm = String(textoFaixa || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const tokens = norm.replace(/[^0-9A-Z]/g, ' ').split(/\s+/).filter(Boolean);
  const numeros = [];

  tokens.forEach(tk => {
    const digitos = corrigirDigitosTokenBilhete(tk);
    if (!digitos) return;

    if (digitos.length <= 2) {
      const n = parseInt(digitos, 10);
      if (n >= 1 && n <= 60) numeros.push(n);
    } else if (digitos.length % 2 === 0 && digitos.length <= 12) {
      // Caso dois pares tenham vindo colados sem espaço (ex.: "0409" -> 04, 09)
      const pares = [];
      let todosValidos = true;
      for (let i = 0; i < digitos.length; i += 2) {
        const n = parseInt(digitos.slice(i, i + 2), 10);
        if (n >= 1 && n <= 60) pares.push(n);
        else { todosValidos = false; break; }
      }
      if (todosValidos) pares.forEach(n => numeros.push(n));
    }
  });

  const unicos = [...new Set(numeros)].sort((a, b) => a - b);
  if (unicos.length >= 6 && unicos.length <= 20) {
    return unicos.map(n => String(n).padStart(2, '0'));
  }
  return [];
}

// A faixa do volante contém uma única linha de dezenas. PSM 7 costuma preservar
// melhor o espaçamento nessa geometria; PSM 6 e o recorte em tons de cinza ficam
// como alternativas para fotos inclinadas, desfocadas ou com pouco contraste.
async function lerDezenasDaFaixaBilhete(bw, w, h, baseCanvas, x1, y1, x2, y2) {
  const margemY = Math.max(8, Math.round((y2 - y1 + 1) * 0.10));
  const faixaY1 = Math.max(0, y1 - margemY);
  const faixaY2 = Math.min(h - 1, y2 + margemY);
  const recorte = montarCanvasRecorteLimpo(bw, w, h, x1, faixaY1, x2, faixaY2, true);

  const ler = async (canvas, psm) => {
    const texto = await rodarTesseractBilhete(canvas, {
      psm,
      whitelist: '0123456789 '
    });
    return { texto, dezenas: extrairDezenasDeFaixaJogo(texto) };
  };

  let melhor = await ler(recorte.canvas, '7');
  if (melhor.dezenas.length >= 6) {
    return { ...melhor, zerosLimpos: recorte.zerosLimpos, modo: 'binarizado/psm7' };
  }

  const binarizadoPsm6 = await ler(recorte.canvas, '6');
  if (binarizadoPsm6.dezenas.length > melhor.dezenas.length) melhor = binarizadoPsm6;
  if (melhor.dezenas.length >= 6) {
    return { ...melhor, zerosLimpos: recorte.zerosLimpos, modo: 'binarizado/psm6' };
  }

  const suave = gerarCanvasContrasteSuaveRecorte(baseCanvas, x1, faixaY1, x2, faixaY2);
  const suavePsm7 = await ler(suave, '7');
  if (suavePsm7.dezenas.length > melhor.dezenas.length) melhor = suavePsm7;
  if (melhor.dezenas.length >= 6) {
    return { ...melhor, zerosLimpos: recorte.zerosLimpos, modo: 'contraste/psm7' };
  }

  const suavePsm6 = await ler(suave, '6');
  if (suavePsm6.dezenas.length > melhor.dezenas.length) melhor = suavePsm6;
  return { ...melhor, zerosLimpos: recorte.zerosLimpos, modo: 'alternativas' };
}

function extrairJogosBilheteLocal(textoBruto) {
  const linhas = String(textoBruto || '').split(/\r?\n/).map(l => l.trim());
  const jogos = [];
  const vistos = new Set();

  const ehSeparador = l => !l || /^[-_=.~•·*—–\s]+$/.test(l);

  const ehCabecalhoOuRodape = norm => {
    if (/\b(MEGA|VIRADA|PARTIU|APOSTAR|BILH|MILH|VALEND|CAIXA|LOTERIC|TERMINAL|HORA|C[O0]NC|T[O0]TAL|VAL[O0]R|PREMI|AUTENTIC)\b/.test(norm)) {
      return true;
    }
    if (/R\s*[\$S5]\s*\d/.test(norm)) return true;
    if (/\d{2}:\d{2}/.test(norm)) return true;
    if (/\d{2}[\/.-]\d{2}[\/.-]\d{2,4}/.test(norm)) return true;
    if (/\b\d{1,2}\s*(JAN|FEV|FEB|MAR|ABR|APR|MAI|MAY|JUN|JUL|AG[O0]|AUG|SET|SEP|[O0]UT|[O0]CT|N[O0]V|DEZ|DEC)\s*\d{4}\b/.test(norm)) return true;
    if (/[A-Z0-9]{4,}-[A-Z0-9]{6,}/.test(norm)) return true;
    if (/\d{7,}/.test(norm)) return true;
    return false;
  };

  let blocoAtual = [];

  const fecharBloco = () => {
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
      fecharBloco();
      return;
    }

    const norm = linhaOriginal.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (ehCabecalhoOuRodape(norm)) {
      fecharBloco();
      return;
    }

    const temPrefixo = /^\s*(?:(?:JOGO|APOSTA)\s*)?[A-J]\s*[:.)\-]?\s+/.test(norm);
    const tratada = norm
      .replace(/^\s*(?:JOGO|APOSTA)\s*\d+\s*[:.)\-]\s*/i, ' ')
      .replace(/^\s*(?:JOGO|APOSTA)?\s*[A-J]\s*[:.)\-]?\s+(?=[0-6OQØDIL|][0-9OQØDIL|]\b)/i, ' ');

    const tokensBrutos = tratada.replace(/[^\w|@]/g, ' ').split(/\s+/).filter(Boolean);
    let tokensNum = [];

    tokensBrutos.forEach(tk => {
      if (/^[0-9OQØDIL|@]{1,2}$/.test(tk) && /\d/.test(tk)) {
        const limpo = corrigirDigitosTokenBilhete(tk);
        if (limpo.length >= 1 && limpo.length <= 2) tokensNum.push(limpo);
      }
    });

    if (
      tokensNum.length >= 7 &&
      tokensNum[0].length === 1 &&
      tokensNum.slice(1).every(t => t.length === 2)
    ) {
      tokensNum = tokensNum.slice(1);
    }

    const dezenasLinha = tokensNum
      .map(t => parseInt(t, 10))
      .filter(n => !isNaN(n) && n >= 1 && n <= 60);

    if (dezenasLinha.length === 0) {
      fecharBloco();
      return;
    }

    if (temPrefixo && blocoAtual.length > 0) {
      fecharBloco();
    }

    if (blocoAtual.length === 0) {
      blocoAtual = dezenasLinha;
    } else {
      const ultimoBloco = blocoAtual[blocoAtual.length - 1];
      const primeiroLinha = dezenasLinha[0];
      if (!temPrefixo && primeiroLinha > ultimoBloco && (blocoAtual.length + dezenasLinha.length) <= 20) {
        blocoAtual = blocoAtual.concat(dezenasLinha);
      } else {
        fecharBloco();
        blocoAtual = dezenasLinha;
      }
    }
  });

  fecharBloco();
  return jogos;
}

// =========================================================================
// LEITOR DEDICADO — LOTERIAS ONLINE CAIXA (PDF DIGITAL, VETORIAL OU PRINT)
// =========================================================================
function montarFaixaConcursosOnline_(iniNum, fimNum) {
  if (isNaN(iniNum) || iniNum < 100 || iniNum > 99999) {
    return { concursoInicio: '', concursoFim: '', concursos: [], concursoDisplay: '' };
  }
  const fimValido = !isNaN(fimNum) && fimNum >= iniNum && (fimNum - iniNum) < 50;
  const fimFinal = fimValido ? fimNum : iniNum;
  const concursos = [];
  for (let c = iniNum; c <= fimFinal; c++) concursos.push(String(c));
  return {
    concursoInicio: String(iniNum),
    concursoFim: String(fimFinal),
    concursos,
    concursoDisplay: iniNum === fimFinal ? String(iniNum) : `${iniNum} a ${fimFinal}`
  };
}

function extrairConcursosColunaLoteriasOnline_(textoBruto) {
  const norm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  let minIni = Infinity;
  let maxFim = 0;

  const registrar = (a, b) => {
    const n1 = parseInt(corrigirDigitosTokenBilhete(a), 10);
    const n2 = b ? parseInt(corrigirDigitosTokenBilhete(b), 10) : n1;
    if (isNaN(n1) || n1 < 100 || n1 > 99999) return;
    const f = (!isNaN(n2) && n2 >= n1 && (n2 - n1) < 50) ? n2 : n1;
    if (n1 < minIni) minIni = n1;
    if (f > maxFim) maxFim = f;
  };

  const linhas = norm.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  linhas.forEach(linha => {
    const mFaixa = linha.match(/\b([0-9OQØDIL|]{4,5})\s*(?:AT[E3]|A|-|–|\/)\s*([0-9OQØDIL|]{4,5})\b/);
    if (mFaixa) {
      registrar(mFaixa[1], mFaixa[2]);
      return;
    }
    const mDois = linha.match(/\b([0-9OQØDIL|]{4,5})\s+([0-9OQØDIL|]{4,5})\b/);
    if (mDois) {
      registrar(mDois[1], mDois[2]);
      return;
    }
    const mUm = linha.match(/\b([0-9OQØDIL|]{4,5})\b/);
    if (mUm) {
      registrar(mUm[1], mUm[1]);
    }
  });

  if (minIni < Infinity && maxFim >= minIni && (maxFim - minIni) < 50) {
    return montarFaixaConcursosOnline_(minIni, maxFim);
  }
  return { concursoInicio: '', concursoFim: '', concursos: [], concursoDisplay: '' };
}

function extrairValorResumoLoteriasOnline_(textoBruto) {
  const linhas = String(textoBruto || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const extrairRS = str => {
    const norm = String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    const rx = /(?:R\s*[\$S5]\s*)?([0-9OQØD]{1,3}(?:\.[0-9OQØD]{3})*|[0-9OQØD]+)\s*[,.]\s*([0-9OQØD]{2})\b/g;
    let m;
    let ultimo = null;
    while ((m = rx.exec(norm)) !== null) {
      const inteiro = corrigirDigitosTokenBilhete(m[1].replace(/\./g, ''));
      const centavos = corrigirDigitosTokenBilhete(m[2]);
      const v = parseFloat(`${inteiro}.${centavos}`);
      if (!isNaN(v) && v > 0) ultimo = Number(v.toFixed(2));
    }
    return ultimo;
  };

  // 1. Prioridade máxima: "Total de Apostas Efetivadas"
  for (let i = 0; i < linhas.length; i++) {
    const n = linhas[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (/EFETIVAD/.test(n) && !/NAO\s+EFETIVAD/.test(n)) {
      const v = extrairRS(n);
      if (v !== null) return v;
    }
  }

  // 2. Segunda prioridade: "Total da Compra"
  for (let i = 0; i < linhas.length; i++) {
    const n = linhas[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (/T[O0]TAL\s+DA\s+C[O0]MPRA/.test(n)) {
      const v = extrairRS(n);
      if (v !== null) return v;
    }
  }

  // 3. Fallback: primeiro R$ positivo que não seja devolução/processamento
  for (let i = 0; i < linhas.length; i++) {
    const n = linhas[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (/PROCESSAMENT|DEVOLVID|DEVOLUCAO|NAO\s+EFETIVAD/.test(n)) continue;
    const v = extrairRS(n);
    if (v !== null) return v;
  }

  return null;
}

function extrairDataCompraLoteriasOnline_(textoBruto) {
  const norm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const mDataCompra = norm.match(/DATA\s+D[AO]\s+C[O0]MPRA\s*[:\-]?\s*([0-3OQØD][0-9OQØD])[\/.-]([0-1OQØD][0-9OQØD])[\/.-]([12][0-9OQØD]{3})/);
  if (mDataCompra) {
    const d = parseInt(corrigirDigitosTokenBilhete(mDataCompra[1]), 10);
    const m = parseInt(corrigirDigitosTokenBilhete(mDataCompra[2]), 10);
    const a = parseInt(corrigirDigitosTokenBilhete(mDataCompra[3]), 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && a >= 2000 && a <= 2100) {
      const fmt = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
      return { data_bilhete: fmt, data_bilhete_raw: fmt };
    }
  }

  const padrao = normalizarDataBilheteCaixa(norm);
  if (padrao.data_bilhete) return padrao;

  // Fallback para formato curto do cabeçalho do navegador (ex: 08/12/26)
  const mCurto = norm.match(/\b(\d{2})\/(\d{2})\/(\d{2})\b/);
  if (mCurto) {
    const d = parseInt(mCurto[1], 10);
    const m = parseInt(mCurto[2], 10);
    const a = 2000 + parseInt(mCurto[3], 10);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      const fmt = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
      return { data_bilhete: fmt, data_bilhete_raw: mCurto[0] };
    }
  }

  return { data_bilhete: '', data_bilhete_raw: '' };
}

function parsearTextoLoteriasOnline_(textoBruto) {
  const norm = String(textoBruto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const ehLoteriasOnline =
    /LOTERIASONLINE\.CAIXA|SILCE-WEB|SITUACAO\s+DA\s+APOSTA|TOTAL\s+DA\s+COMPRA|TOTAL\s+DE\s+APOSTAS\s+EFETIVADAS/.test(norm);
  if (!ehLoteriasOnline) return null;

  const linhas = norm.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const jogos = [];
  let minConc = Infinity;
  let maxConc = 0;
  let somaApostas = 0;

  linhas.forEach(linha => {
    if (/TOTAL\s+DA\s+COMPRA|TOTAL\s+DE\s+APOSTAS|DEVOLVID|NUMERO\s+D[AO]\s+COMPRA|MEIO\s+DE\s+PAGAMENTO|SALVAR\s+CARRINHO/.test(linha)) {
      return;
    }

    const mConc = linha.match(/\b(\d{4,5})\s*(?:A|ATE|-|–)\s*(\d{4,5})\b/);
    let parteDezenas = linha;
    if (mConc) {
      const n1 = parseInt(mConc[1], 10);
      const n2 = parseInt(mConc[2], 10);
      if (n1 >= 100 && n2 >= n1 && (n2 - n1) < 50) {
        if (n1 < minConc) minConc = n1;
        if (n2 > maxConc) maxConc = n2;
      }
      parteDezenas = linha.slice(0, mConc.index);
    } else if (/EFETIVAD|R\s*\$/.test(linha)) {
      parteDezenas = linha.split(/EFETIVAD|R\s*\$/)[0];
      const mConcSimples = parteDezenas.match(/\b(\d{4,5})\b/);
      if (mConcSimples) {
        const n1 = parseInt(mConcSimples[1], 10);
        if (n1 >= 1000 && n1 <= 99999) {
          if (n1 < minConc) minConc = n1;
          if (n1 > maxConc) maxConc = n1;
          parteDezenas = parteDezenas.slice(0, mConcSimples.index);
        }
      }
    }

    const dez = extrairDezenasDeFaixaJogo(parteDezenas);
    if (dez.length >= 6) {
      jogos.push(dez);
      const mVal = linha.match(/R\s*\$\s*(\d{1,3}(?:\.\d{3})*|\d+)\s*,\s*(\d{2})\b/);
      if (mVal) {
        const v = parseFloat(`${mVal[1].replace(/\./g, '')}.${mVal[2]}`);
        if (!isNaN(v) && v > 0) somaApostas = Number((somaApostas + v).toFixed(2));
      }
    }
  });

  if (jogos.length === 0) return null;

  const conc = (minConc < Infinity && maxConc >= minConc && (maxConc - minConc) < 50)
    ? montarFaixaConcursosOnline_(minConc, maxConc)
    : extrairConcursosColunaLoteriasOnline_(norm);
  const valorResumo = extrairValorResumoLoteriasOnline_(textoBruto);
  const valorTotal = valorResumo !== null ? valorResumo : (somaApostas > 0 ? somaApostas : null);
  const dataInfo = extrairDataCompraLoteriasOnline_(textoBruto);

  return {
    jogos,
    concursoInicio: conc.concursoInicio,
    concursoFim: conc.concursoFim,
    concursos: conc.concursos,
    concursoDisplay: conc.concursoDisplay,
    valorTotal,
    dataBilhete: dataInfo.data_bilhete,
    dataBilheteRaw: dataInfo.data_bilhete_raw
  };
}

// Detecta a grade exata de 4 colunas (5 bordas verticais) da tabela Loterias Online Caixa
function detectarTabelaLoteriasOnline_(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 600 || h < 400) return null;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  const yScan0 = Math.floor(h * 0.06);
  const yScan1 = Math.floor(h * 0.90);
  const scanH = yScan1 - yScan0;
  const minTblH = Math.max(70, Math.floor(h * 0.10));

  const ehNaoBranco = (x, y) => {
    const idx = (y * w + x) * 4;
    return data[idx] < 248 || data[idx + 1] < 248 || data[idx + 2] < 248;
  };

  // Passo 1: amostra vertical rápida para achar colunas candidatas a borda vertical contínua
  const colInfo = [];
  const passoAmostra = Math.max(2, Math.floor(scanH / 120));
  for (let x = 0; x < w; x++) {
    let hits = 0;
    let totalAmostras = 0;
    for (let y = yScan0; y < yScan1; y += passoAmostra) {
      totalAmostras++;
      if (ehNaoBranco(x, y)) hits++;
    }
    if (hits / Math.max(1, totalAmostras) < 0.14) continue;

    // Mede o maior segmento vertical contínuo nessa coluna (tolerando até 3px de anti-alias)
    let bestLen = 0, bestY0 = 0, bestY1 = 0;
    let curY0 = -1, curY1 = -1, gap = 0;
    for (let y = yScan0; y < yScan1; y++) {
      if (ehNaoBranco(x, y)) {
        if (curY0 < 0) { curY0 = y; curY1 = y; gap = 0; }
        else { curY1 = y; gap = 0; }
      } else if (curY0 >= 0) {
        gap++;
        if (gap > 3) {
          const len = curY1 - curY0 + 1;
          if (len > bestLen) { bestLen = len; bestY0 = curY0; bestY1 = curY1; }
          curY0 = -1; curY1 = -1; gap = 0;
        }
      }
    }
    if (curY0 >= 0) {
      const len = curY1 - curY0 + 1;
      if (len > bestLen) { bestLen = len; bestY0 = curY0; bestY1 = curY1; }
    }

    if (bestLen >= minTblH) {
      colInfo.push({ x, len: bestLen, y0: bestY0, y1: bestY1 });
    }
  }

  if (colInfo.length < 5) return null;

  // Agrupa colunas adjacentes da mesma borda vertical (espessura até 6px)
  const gruposV = [];
  colInfo.forEach(c => {
    const ult = gruposV[gruposV.length - 1];
    if (!ult || c.x > ult.maxX + 6) {
      gruposV.push({ best: c, maxX: c.x });
    } else {
      ult.maxX = c.x;
      if (c.len > ult.best.len) ult.best = c;
    }
  });

  if (gruposV.length < 5) return null;

  let maxLen = 0;
  gruposV.forEach(g => { if (g.best.len > maxLen) maxLen = g.best.len; });

  const bordas = gruposV
    .map(g => g.best)
    .filter(b => b.len >= maxLen * 0.78)
    .sort((a, b) => a.x - b.x);

  if (bordas.length !== 5) return null;

  const xs = bordas.map(b => b.x);
  const tblW = xs[4] - xs[0];
  if (tblW < w * 0.50) return null;

  // Valida proporções das 4 colunas: Mega-Sena | Concurso | Situação | Valor
  const p1 = (xs[1] - xs[0]) / tblW;
  const p2 = (xs[2] - xs[1]) / tblW;
  const p3 = (xs[3] - xs[2]) / tblW;
  const p4 = (xs[4] - xs[3]) / tblW;
  if (p1 < 0.18 || p1 > 0.52 || p2 < 0.08 || p2 > 0.30 || p3 < 0.12 || p3 > 0.36 || p4 < 0.12 || p4 > 0.36) {
    return null;
  }

  const y0s = bordas.map(b => b.y0).sort((a, b) => a - b);
  const y1s = bordas.map(b => b.y1).sort((a, b) => a - b);
  const tblY0 = y0s[2];
  const tblY1 = y1s[2];

  // Detecta linhas horizontais dentro da tabela
  const hLines = [];
  const stepX = Math.max(1, Math.floor(tblW / 240));
  let emH = false, hyStart = 0;
  for (let y = tblY0; y <= tblY1; y++) {
    let hits = 0, tot = 0;
    for (let x = xs[0]; x <= xs[4]; x += stepX) {
      tot++;
      if (ehNaoBranco(x, y)) hits++;
    }
    if (hits / Math.max(1, tot) >= 0.72) {
      if (!emH) { emH = true; hyStart = y; }
    } else if (emH) {
      hLines.push(Math.round((hyStart + y - 1) / 2));
      emH = false;
    }
  }
  if (emH) hLines.push(Math.round((hyStart + tblY1) / 2));

  // Primeira linha horizontal após o cabeçalho ("Mega-Sena | Concurso | ...")
  let headerSep = null;
  const minHeadH = Math.max(14, Math.floor(h * 0.006));
  const maxHeadH = Math.floor(h * 0.06);
  for (let i = 0; i < hLines.length; i++) {
    const dy = hLines[i] - tblY0;
    if (dy >= minHeadH && dy <= maxHeadH) {
      headerSep = hLines[i];
      break;
    }
  }

  const bodyY0 = headerSep ? (headerSep + 2) : (tblY0 + Math.floor(h * 0.016));
  const bodyY1 = tblY1 - 2;
  if (bodyY1 <= bodyY0 + 15) return null;

  // Detecta caixa verde de cabeçalho acima da tabela (contém "Data da Compra: DD/MM/AAAA")
  let greenY0 = -1, greenY1 = -1;
  for (let y = 0; y < tblY0; y++) {
    let gHits = 0, tot = 0;
    for (let x = xs[0]; x <= xs[4]; x += stepX) {
      tot++;
      const idx = (y * w + x) * 4;
      const r = data[idx], g = data[idx + 1];
      if (g > 100 && (g - r) > 45 && r < 100) gHits++;
    }
    if (gHits / Math.max(1, tot) >= 0.45) {
      if (greenY0 < 0) greenY0 = y;
      greenY1 = y;
    }
  }
  const headerBox = (greenY0 >= 0 && (greenY1 - greenY0) > 15)
    ? { y0: greenY0, y1: greenY1, verde: true }
    : (tblY0 > Math.floor(h * 0.06) ? { y0: Math.max(0, tblY0 - Math.floor(h * 0.09)), y1: tblY0 - 2, verde: false } : null);

  // Detecta caixa de resumo abaixo da tabela ("Total da Compra" / "Total de Apostas Efetivadas")
  const sumMaxY = Math.min(h - 1, tblY1 + Math.floor(h * 0.30));
  let sumY0 = -1, sumY1 = -1;
  for (let y = tblY1 + 4; y <= sumMaxY; y++) {
    let hits = 0, tot = 0;
    for (let x = xs[0]; x <= xs[4]; x += stepX) {
      tot++;
      if (ehNaoBranco(x, y)) hits++;
    }
    if (hits / Math.max(1, tot) >= 0.72) {
      if (sumY0 < 0) sumY0 = y;
      sumY1 = y;
    }
  }
  const summaryBox = (sumY0 >= 0 && (sumY1 - sumY0) > 30) ? { y0: sumY0, y1: sumY1 } : null;

  return {
    xs,
    tblW,
    tblY0,
    tblY1,
    headerSep,
    bodyY0,
    bodyY1,
    hLines,
    headerBox,
    summaryBox,
    data,
    w,
    h
  };
}

// Extrai uma região mantendo SOMENTE pixels escuros neutros (apaga ícone azul/ciano da Teimosinha)
function extrairRegiaoNeutraLoteriasOnline_(layout, x0, y0, x1, y1, maxChroma = 40, maxLum = 190) {
  const rx0 = Math.max(0, Math.floor(x0));
  const ry0 = Math.max(0, Math.floor(y0));
  const rx1 = Math.min(layout.w - 1, Math.ceil(x1));
  const ry1 = Math.min(layout.h - 1, Math.ceil(y1));
  const rw = Math.max(1, rx1 - rx0 + 1);
  const rh = Math.max(1, ry1 - ry0 + 1);

  const gray = new Uint8Array(rw * rh);
  const rowInk = new Int32Array(rh);
  const src = layout.data;
  const W = layout.w;

  for (let y = 0; y < rh; y++) {
    let ink = 0;
    const srcRow = (ry0 + y) * W;
    const dstRow = y * rw;
    for (let x = 0; x < rw; x++) {
      const idx = (srcRow + rx0 + x) * 4;
      const r = src[idx], g = src[idx + 1], b = src[idx + 2];
      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const lum = Math.round((r + g + b) / 3);
      if (lum < maxLum && (maxC - minC) < maxChroma) {
        gray[dstRow + x] = lum;
        ink++;
      } else {
        gray[dstRow + x] = 255;
      }
    }
    rowInk[y] = ink;
  }

  return { gray, rowInk, rw, rh, rx0, ry0 };
}

function detectarBandasHorizontaisNeutras_(rowInk, minInk = 4) {
  const bandas = [];
  let em = false, sy = 0;
  for (let y = 0; y < rowInk.length; y++) {
    if (rowInk[y] >= minInk) {
      if (!em) { em = true; sy = y; }
    } else if (em) {
      if ((y - sy) >= 5) bandas.push({ y0: sy, y1: y - 1, h: y - sy });
      em = false;
    }
  }
  if (em && (rowInk.length - sy) >= 5) {
    bandas.push({ y0: sy, y1: rowInk.length - 1, h: rowInk.length - sy });
  }
  return bandas;
}

function criarCanvasDeRecorteNeutro_(reg, y0, y1, xMinOpt, xMaxOpt, scaleUp = 3, pad = 16) {
  const cy0 = Math.max(0, y0 - 3);
  const cy1 = Math.min(reg.rh - 1, y1 + 3);
  const limX0 = xMinOpt !== undefined ? Math.max(0, xMinOpt) : 0;
  const limX1 = xMaxOpt !== undefined ? Math.min(reg.rw - 1, xMaxOpt) : (reg.rw - 1);

  let minX = limX1 + 1;
  let maxX = -1;
  for (let y = cy0; y <= cy1; y++) {
    const off = y * reg.rw;
    for (let x = limX0; x <= limX1; x++) {
      if (reg.gray[off + x] < 195) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (maxX < minX) return null;

  const cx0 = Math.max(limX0, minX - 6);
  const cx1 = Math.min(limX1, maxX + 6);
  const cw = cx1 - cx0 + 1;
  const ch = cy1 - cy0 + 1;

  const tmp = document.createElement('canvas');
  tmp.width = cw;
  tmp.height = ch;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  const imgData = tctx.createImageData(cw, ch);
  const dst = imgData.data;

  for (let y = 0; y < ch; y++) {
    const srcOff = (cy0 + y) * reg.rw + cx0;
    const dstOff = y * cw * 4;
    for (let x = 0; x < cw; x++) {
      const v = reg.gray[srcOff + x];
      const p = dstOff + x * 4;
      dst[p] = dst[p + 1] = dst[p + 2] = v;
      dst[p + 3] = 255;
    }
  }
  tctx.putImageData(imgData, 0, 0);

  const sw = Math.max(1, Math.round(cw * scaleUp));
  const sh = Math.max(1, Math.round(ch * scaleUp));
  const out = document.createElement('canvas');
  out.width = sw + pad * 2;
  out.height = sh + pad * 2;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, out.width, out.height);
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(tmp, 0, 0, cw, ch, pad, pad, sw, sh);
  return out;
}

function empilharCanvasesComEspacamento_(listaCanvases, gapY = 22, padX = 28, padY = 24) {
  const validos = listaCanvases.filter(Boolean);
  if (validos.length === 0) return null;
  let maxW = 0;
  let totalH = padY * 2 + gapY * Math.max(0, validos.length - 1);
  validos.forEach(c => {
    if (c.width > maxW) maxW = c.width;
    totalH += c.height;
  });

  const sheet = document.createElement('canvas');
  sheet.width = maxW + padX * 2;
  sheet.height = totalH;
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  let cy = padY;
  validos.forEach(c => {
    ctx.drawImage(c, padX, cy);
    cy += c.height + gapY;
  });
  return sheet;
}

// Lê 1 página de tabela Loterias Online Caixa com alta precisão e velocidade
async function lerTabelaLoteriasOnline_(canvas, layout, onProg, logsOcr) {
  const xs = layout.xs;
  const logs = Array.isArray(logsOcr) ? logsOcr : [];
  logs.push(`Loterias Online detectado: ${layout.w}x${layout.h} | Colunas X=[${xs.join(',')}] | Tabela Y=${layout.bodyY0}..${layout.bodyY1}`);

  // 1. COLUNA 1 (JOGOS / DEZENAS) — apaga ícone ciano da Teimosinha e agrupa linhas por jogo
  const regCol1 = extrairRegiaoNeutraLoteriasOnline_(layout, xs[0] + 5, layout.bodyY0, xs[1] - 5, layout.bodyY1, 38, 190);
  const bandasCol1 = detectarBandasHorizontaisNeutras_(regCol1.rowInk, 4);

  let somaH = 0;
  bandasCol1.forEach(b => { somaH += b.h; });
  const avgBandH = bandasCol1.length > 0 ? (somaH / bandasCol1.length) : 14;
  const scaleJogos = Math.min(4.2, Math.max(2.0, 40 / Math.max(9, avgBandH)));

  // Agrupa bandas pertencentes ao mesmo jogo (para apostas com 7 a 20 dezenas em 2 linhas)
  const gruposJogos = [];
  bandasCol1.forEach(b => {
    const absY0 = regCol1.ry0 + b.y0;
    const absY1 = regCol1.ry0 + b.y1;
    const ult = gruposJogos[gruposJogos.length - 1];
    if (ult) {
      const temLinhaEntre = layout.hLines.some(hy => hy > ult.absY1 && hy < absY0);
      const gap = b.y0 - ult.y1;
      if (!temLinhaEntre && gap <= Math.max(16, Math.round(avgBandH * 2.1))) {
        ult.y1 = b.y1;
        ult.absY1 = absY1;
        ult.multiLinha = true;
        return;
      }
    }
    gruposJogos.push({ y0: b.y0, y1: b.y1, absY0, absY1, multiLinha: false });
  });

  logs.push(`Coluna Mega-Sena: ${bandasCol1.length} faixa(s) -> ${gruposJogos.length} jogo(s) (escala=${scaleJogos.toFixed(1)}x)`);

  // Gera crops individuais e empilha os jogos de 1 linha em lotes de até 10 para OCR rápido
  const jogosCrops = gruposJogos.map(g => ({
    grupo: g,
    canvas: criarCanvasDeRecorteNeutro_(regCol1, g.y0, g.y1, undefined, undefined, scaleJogos, 6)
  })).filter(it => Boolean(it.canvas));

  const jogosLidos = [];
  const simples = jogosCrops.filter(it => !it.grupo.multiLinha);
  const multi = jogosCrops.filter(it => it.grupo.multiLinha);
  const loteTam = 10;

  for (let start = 0; start < simples.length; start += loteTam) {
    if (typeof onProg === 'function') {
      const pct = 18 + Math.round(((start + 1) / Math.max(1, simples.length + 3)) * 52);
      onProg(pct, `Lendo jogos ${start + 1} a ${Math.min(simples.length, start + loteTam)} de ${jogosCrops.length}...`);
    }

    const fatia = simples.slice(start, start + loteTam);
    const sheet = empilharCanvasesComEspacamento_(fatia.map(f => f.canvas), 24, 30, 24);
    const txtLote = sheet
      ? await rodarTesseractBilhete(sheet, { psm: '6', whitelist: '0123456789 ' })
      : '';
    const linhasLote = txtLote.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsedLote = linhasLote.map(l => extrairDezenasDeFaixaJogo(l)).filter(d => d.length >= 6);

    if (parsedLote.length === fatia.length) {
      parsedLote.forEach((dez, idx) => {
        jogosLidos.push({ y: fatia[idx].grupo.y0, dezenas: dez });
      });
      logs.push(`Lote ${start + 1}-${start + fatia.length} OK (${parsedLote.length}/${fatia.length}):\n` + parsedLote.map((d, i) => `  #${start + i + 1}: ${d.join(' ')}`).join('\n'));
    } else {
      // Fallback linha a linha apenas neste lote se alguma linha falhou ou mesclou
      logs.push(`Lote ${start + 1}-${start + fatia.length} divergente (${parsedLote.length}/${fatia.length}) -> lendo individualmente`);
      for (let k = 0; k < fatia.length; k++) {
        const tInd = await rodarTesseractBilhete(fatia[k].canvas, { psm: '7', whitelist: '0123456789 ' });
        let dez = extrairDezenasDeFaixaJogo(tInd);
        if (dez.length < 6) {
          const tInd6 = await rodarTesseractBilhete(fatia[k].canvas, { psm: '6', whitelist: '0123456789 ' });
          const dez6 = extrairDezenasDeFaixaJogo(tInd6);
          if (dez6.length > dez.length) dez = dez6;
        }
        if (dez.length >= 6) {
          jogosLidos.push({ y: fatia[k].grupo.y0, dezenas: dez });
        }
        logs.push(`  Linha #${start + k + 1}: "${tInd.trim()}" => [${dez.join(' ')}]`);
      }
    }
  }

  for (let m = 0; m < multi.length; m++) {
    const tMulti = await rodarTesseractBilhete(multi[m].canvas, { psm: '6', whitelist: '0123456789 ' });
    const dez = extrairDezenasDeFaixaJogo(tMulti);
    if (dez.length >= 6) {
      jogosLidos.push({ y: multi[m].grupo.y0, dezenas: dez });
    }
    logs.push(`Jogo multi-linha #${m + 1}: "${tMulti.trim()}" => [${dez.join(' ')}]`);
  }

  jogosLidos.sort((a, b) => a.y - b.y);
  const jogosFinais = jogosLidos.map(j => j.dezenas);

  // 2. COLUNA 2 (CONCURSO INICIAL E FINAL) — lê primeira e última linha da coluna Concurso
  if (typeof onProg === 'function') onProg(74, 'Lendo concurso inicial e final...');
  const regCol2 = extrairRegiaoNeutraLoteriasOnline_(layout, xs[1] + 5, layout.bodyY0, xs[2] - 5, layout.bodyY1, 45, 195);
  const bandasCol2 = detectarBandasHorizontaisNeutras_(regCol2.rowInk, 3);
  let conc = { concursoInicio: '', concursoFim: '', concursos: [], concursoDisplay: '' };

  if (bandasCol2.length > 0) {
    const amostrasIdx = bandasCol2.length === 1
      ? [0]
      : (bandasCol2.length === 2 ? [0, 1] : [0, Math.floor(bandasCol2.length / 2), bandasCol2.length - 1]);
    const scaleC2 = Math.min(4.0, Math.max(2.2, 38 / Math.max(9, bandasCol2[0].h)));
    const cropsC2 = amostrasIdx.map(idx => criarCanvasDeRecorteNeutro_(regCol2, bandasCol2[idx].y0, bandasCol2[idx].y1, undefined, undefined, scaleC2, 8));
    const sheetC2 = empilharCanvasesComEspacamento_(cropsC2, 20, 24, 20);
    if (sheetC2) {
      const txtC2 = await rodarTesseractBilhete(sheetC2, { psm: '6' });
      logs.push(`--- COLUNA CONCURSO ---\n${txtC2.trim()}`);
      conc = extrairConcursosColunaLoteriasOnline_(txtC2);
    }
  }

  // 3. CAIXA DE RESUMO (VALOR TOTAL DA COMPRA / APOSTAS EFETIVADAS)
  if (typeof onProg === 'function') onProg(84, 'Lendo valor total e data da compra...');
  let valorResumo = null;
  let somaCol4 = null;

  if (layout.summaryBox) {
    const regSum = extrairRegiaoNeutraLoteriasOnline_(
      layout,
      xs[0] + 4,
      layout.summaryBox.y0 + 3,
      xs[4] - 4,
      layout.summaryBox.y1 - 3,
      50,
      195
    );
    const bandasSum = detectarBandasHorizontaisNeutras_(regSum.rowInk, 5);
    const linhasCompactas = [];
    const corteL = Math.floor(regSum.rw * 0.66);
    const corteR = Math.floor(regSum.rw * 0.68);
    const scaleSum = Math.min(2.6, Math.max(1.5, 34 / Math.max(12, bandasSum[0] ? bandasSum[0].h : 24)));

    bandasSum.forEach(b => {
      const cEsq = criarCanvasDeRecorteNeutro_(regSum, b.y0, b.y1, 0, corteL, scaleSum, 4);
      const cDir = criarCanvasDeRecorteNeutro_(regSum, b.y0, b.y1, corteR, regSum.rw - 1, scaleSum, 4);
      if (!cEsq && !cDir) return;
      const wRow = (cEsq ? cEsq.width : 0) + (cEsq && cDir ? 44 : 0) + (cDir ? cDir.width : 0);
      const hRow = Math.max(cEsq ? cEsq.height : 0, cDir ? cDir.height : 0);
      const rowCv = document.createElement('canvas');
      rowCv.width = Math.max(1, wRow);
      rowCv.height = Math.max(1, hRow);
      const rctx = rowCv.getContext('2d', { willReadFrequently: true });
      rctx.fillStyle = '#ffffff';
      rctx.fillRect(0, 0, rowCv.width, rowCv.height);
      if (cEsq) rctx.drawImage(cEsq, 0, 0);
      if (cDir) rctx.drawImage(cDir, (cEsq ? cEsq.width + 44 : 0), 0);
      linhasCompactas.push(rowCv);
    });

    const sheetSum = empilharCanvasesComEspacamento_(linhasCompactas, 16, 24, 20);
    if (sheetSum) {
      const txtSum = await rodarTesseractBilhete(sheetSum, { psm: '6' });
      logs.push(`--- RESUMO DA COMPRA ---\n${txtSum.trim()}`);
      valorResumo = extrairValorResumoLoteriasOnline_(txtSum);
    }
  }

  // Fallback se a página não tiver caixa de resumo (ex.: PDF multipágina ou print parcial): soma Coluna 4
  if (valorResumo === null) {
    const regCol4 = extrairRegiaoNeutraLoteriasOnline_(layout, xs[3] + 5, layout.bodyY0, xs[4] - 5, layout.bodyY1, 45, 195);
    const bandasCol4 = detectarBandasHorizontaisNeutras_(regCol4.rowInk, 3);
    if (bandasCol4.length > 0) {
      const scaleC4 = Math.min(3.8, Math.max(2.0, 38 / Math.max(9, bandasCol4[0].h)));
      const cropsC4 = bandasCol4.map(b => criarCanvasDeRecorteNeutro_(regCol4, b.y0, b.y1, undefined, undefined, scaleC4, 6));
      const sheetC4 = empilharCanvasesComEspacamento_(cropsC4, 18, 24, 20);
      if (sheetC4) {
        const txtC4 = await rodarTesseractBilhete(sheetC4, { psm: '6', whitelist: 'R$0123456789,. ' });
        logs.push(`--- COLUNA VALOR DA APOSTA ---\n${txtC4.trim()}`);
        const rxVal = /(?:R\s*\$\s*)?(\d{1,3}(?:\.\d{3})*|\d+)\s*[,.]\s*(\d{2})\b/g;
        let m, soma = 0, qtdVal = 0;
        while ((m = rxVal.exec(txtC4)) !== null) {
          const v = parseFloat(`${m[1].replace(/\./g, '')}.${m[2]}`);
          if (!isNaN(v) && v > 0) { soma += v; qtdVal++; }
        }
        if (qtdVal > 0) somaCol4 = Number(soma.toFixed(2));
      }
    }
  }

  // 4. CABEÇALHO VERDE (DATA DA COMPRA)
  if (typeof onProg === 'function') onProg(92, 'Lendo data da compra...');
  let dataInfo = { data_bilhete: '', data_bilhete_raw: '' };
  if (layout.headerBox) {
    const hdrX0 = xs[0] + Math.floor(layout.tblW * 0.44);
    const hdrX1 = xs[4] - 4;
    const regHdr = extrairRegiaoNeutraLoteriasOnline_(
      layout,
      hdrX0,
      layout.headerBox.y0 + 3,
      hdrX1,
      layout.headerBox.y1 - 3,
      55,
      195
    );
    const bandasHdr = detectarBandasHorizontaisNeutras_(regHdr.rowInk, 4);
    if (bandasHdr.length > 0) {
      const scaleHdr = Math.min(3.5, Math.max(2.0, 36 / Math.max(9, bandasHdr[bandasHdr.length - 1].h)));
      const cropsHdr = bandasHdr.map(b => criarCanvasDeRecorteNeutro_(regHdr, b.y0, b.y1, undefined, undefined, scaleHdr, 10));
      const sheetHdr = empilharCanvasesComEspacamento_(cropsHdr, 16, 20, 16);
      if (sheetHdr) {
        const txtHdr = await rodarTesseractBilhete(sheetHdr, { psm: '6' });
        logs.push(`--- CABEÇALHO DATA DA COMPRA ---\n${txtHdr.trim()}`);
        dataInfo = extrairDataCompraLoteriasOnline_(txtHdr);
      }
    }
  }

  return {
    jogos: jogosFinais,
    concursoInicio: conc.concursoInicio,
    concursoFim: conc.concursoFim,
    concursos: conc.concursos,
    concursoDisplay: conc.concursoDisplay,
    valorResumo,
    somaCol4,
    valorTotal: valorResumo !== null ? valorResumo : somaCol4,
    dataBilhete: dataInfo.data_bilhete,
    dataBilheteRaw: dataInfo.data_bilhete_raw
  };
}

function parsearBilheteCaixaLocal(textoBruto) {
  const onlineParsed = parsearTextoLoteriasOnline_(textoBruto);
  if (onlineParsed && onlineParsed.jogos.length > 0) {
    return onlineParsed;
  }

  const jogos = extrairJogosBilheteLocal(textoBruto);
  const conc = extrairConcursosBilheteLocal(textoBruto);
  const valorTotal = extrairValorTotalBilheteLocal(textoBruto);
  const dataInfo = normalizarDataBilheteCaixa(textoBruto);

  return {
    jogos,
    concursoInicio: conc.concursoInicio,
    concursoFim: conc.concursoFim,
    concursos: conc.concursos,
    concursoDisplay: conc.concursoDisplay,
    valorTotal,
    dataBilhete: dataInfo.data_bilhete,
    dataBilheteRaw: dataInfo.data_bilhete_raw
  };
}

function mesclarResultadosOCR(r1, r2) {
  const jogos = r2.jogos.length > r1.jogos.length ? r2.jogos : r1.jogos;
  const usarConc2 = (r2.concursos.length > r1.concursos.length) || (!r1.concursoInicio && r2.concursoInicio);

  return {
    jogos,
    concursoInicio: usarConc2 ? r2.concursoInicio : r1.concursoInicio,
    concursoFim: usarConc2 ? r2.concursoFim : r1.concursoFim,
    concursos: usarConc2 ? r2.concursos : r1.concursos,
    concursoDisplay: usarConc2 ? r2.concursoDisplay : r1.concursoDisplay,
    valorTotal: r1.valorTotal !== null ? r1.valorTotal : r2.valorTotal,
    dataBilhete: r1.dataBilhete || r2.dataBilhete,
    dataBilheteRaw: r1.dataBilheteRaw || r2.dataBilheteRaw
  };
}

async function rodarTesseractBilhete(canvas, opcoes = {}, onProgresso) {
  const params = {
    tessedit_pageseg_mode: opcoes.psm || '6',
    preserve_interword_spaces: '1',
    logger: m => {
      if (m.status === 'recognizing text' && typeof onProgresso === 'function') {
        onProgresso(m.progress || 0);
      }
    }
  };
  if (opcoes.whitelist) {
    params.tessedit_char_whitelist = opcoes.whitelist;
  }
  const res = await Tesseract.recognize(canvas, opcoes.lang || 'por', params);
  return (res && res.data && res.data.text) ? res.data.text : '';
}

function atualizarPreviewIntervaloConcursos() {
  const el = document.getElementById('previewIntervaloConcursos');
  const descEl = document.getElementById('rodadaDescricao');
  const ini = parseInt(String(document.getElementById('rodadaConcurso')?.value || '').trim(), 10);
  const fim = parseInt(String(document.getElementById('rodadaConcursoFim')?.value || '').trim(), 10);

  if (isNaN(ini) || ini <= 0) {
    if (descEl) descEl.value = '';
    if (el) el.innerHTML = '';
    if (typeof recalcularPreviewRodada === 'function') recalcularPreviewRodada();
    return;
  }

  if (!isNaN(fim) && fim > 0 && fim < ini) {
    if (descEl) descEl.value = '';
    if (el) el.innerHTML = `<span style="color:#f87171;">⚠️ Concurso final (${fim}) menor que o inicial (${ini}).</span>`;
    if (typeof recalcularPreviewRodada === 'function') recalcularPreviewRodada();
    return;
  }

  const fimValido = (!isNaN(fim) && fim >= ini) ? fim : ini;
  const qtd = (fimValido - ini) + 1;

  if (qtd > 50) {
    if (descEl) descEl.value = '';
    if (el) el.innerHTML = `<span style="color:#f87171;">⚠️ Intervalo muito grande (${qtd} concursos).</span>`;
    if (typeof recalcularPreviewRodada === 'function') recalcularPreviewRodada();
    return;
  }

  const descPadrao = typeof formatarDescricaoRodadaConcursos_ === 'function'
    ? formatarDescricaoRodadaConcursos_(ini, fimValido)
    : `${ini} a ${fimValido}`;
  if (descEl) descEl.value = descPadrao;

  const chaveAlvo = `${ini}_${fimValido}`;
  const jaExisteRodada = (Array.isArray(state.rodadas) ? state.rodadas : []).some(r =>
    typeof obterChaveAgrupamentoRodada_ === 'function' && obterChaveAgrupamentoRodada_(r) === chaveAlvo
  );
  const avisoMerge = jaExisteRodada
    ? `<br/><span style="color:#34d399;">↳ Já existe uma rodada <strong>${descPadrao}</strong>: os novos jogos e o valor serão adicionados automaticamente a ela.</span>`
    : '';

  if (el) {
    if (qtd === 1) {
      el.innerHTML = `<span style="color:#60a5fa;">Concurso único: <strong>${descPadrao}</strong></span>${avisoMerge}`;
    } else {
      el.innerHTML = `<span style="color:#34d399;">Teimosinha: <strong>${qtd} concursos</strong> (${descPadrao})</span>${avisoMerge}`;
    }
  }

  if (typeof recalcularPreviewRodada === 'function') recalcularPreviewRodada();
}

function renderizarResumoChipsOCR(dados) {
  const wrap = document.getElementById('bilheteOcrResumo');
  if (!wrap) return;

  const chips = [];
  if (dados.jogos.length > 0) {
    chips.push(`🎟️ ${dados.jogos.length} jogo${dados.jogos.length > 1 ? 's' : ''}`);
  }
  if (dados.concursoInicio) {
    const labelConc = dados.concursos.length > 1
      ? `Conc. ${dados.concursoInicio} até ${dados.concursoFim} (${dados.concursos.length}x)`
      : `Conc. ${dados.concursoInicio}`;
    chips.push(`🔢 ${labelConc}`);
  }
  if (dados.valorTotal !== null) {
    chips.push(`💰 ${formatBRL(dados.valorTotal)}`);
  }
  if (dados.dataBilhete) {
    chips.push(`📅 ${dados.dataBilhete}`);
  }

  if (chips.length === 0) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  wrap.innerHTML = chips.map(c => `<span class="ocr-chip">${escapeHtml(c)}</span>`).join('');
  wrap.classList.remove('hidden');
}

// =========================================================================
// PIPELINE PRINCIPAL DO OCR (COM DETECÇÃO DE TRACEJADOS + LIMPEZA DE Ø -> 0)
// =========================================================================
async function executarOcrBilheteDeFonte(fonte, loteInfo = null) {
  const progWrap = document.getElementById('bilheteOcrProgressoWrap');
  const progBar = document.getElementById('bilheteOcrBar');
  const progTxt = document.getElementById('bilheteOcrStatus');
  const feedback = document.getElementById('bilheteOcrFeedback');
  const resumoChips = document.getElementById('bilheteOcrResumo');

  const prefixoLote = (loteInfo && loteInfo.totalLote > 1)
    ? `[Foto ${loteInfo.indice}/${loteInfo.totalLote}] `
    : '';

  progWrap.classList.remove('hidden');
  progBar.style.width = '8%';
  progTxt.textContent = `${prefixoLote}Tratando imagem e removendo marca d’água...`;
  feedback.innerHTML = '';

  try {
    let resultado = null;
    let logsOcr = [];
    let fonteImagem = fonte;

    const ehPdf = !(fonte instanceof HTMLCanvasElement) && (
      fonte.type === 'application/pdf' ||
      String(fonte.name || '').toLowerCase().endsWith('.pdf')
    );

    if (ehPdf) {
      progTxt.textContent = `${prefixoLote}Lendo PDF do bilhete...`;
      progBar.style.width = '18%';
      const pdfRes = await extrairTextoOuCanvasDePDFBilhete(fonte);
      if (pdfRes.modo === 'texto') {
        resultado = pdfRes.parsed;
        logsOcr.push('--- PDF TEXTO DIGITAL ---\n' + pdfRes.texto);
        progBar.style.width = '95%';
      } else if (pdfRes.modo === 'paginas' && Array.isArray(pdfRes.paginas) && pdfRes.paginas.length > 0) {
        // Verifica se alguma página é comprovante em tabela do Loterias Online Caixa
        const layoutsPaginas = pdfRes.paginas.map(cv => detectarTabelaLoteriasOnline_(cv));
        const temTabelaOnline = layoutsPaginas.some(Boolean);

        if (temTabelaOnline) {
          const jogosAcum = [];
          let minIni = Infinity;
          let maxFim = 0;
          let valorResumoFinal = null;
          let somaCol4Total = 0;
          let temSomaCol4 = false;
          let dataFinal = '';
          let dataRawFinal = '';

          for (let pIdx = 0; pIdx < pdfRes.paginas.length; pIdx++) {
            const lay = layoutsPaginas[pIdx];
            if (!lay) continue;
            const tagPag = pdfRes.paginas.length > 1 ? `[Pág ${pIdx + 1}/${pdfRes.paginas.length}] ` : '';
            logsOcr.push(`=== LOTERIAS ONLINE CAIXA — PÁGINA ${pIdx + 1}/${pdfRes.paginas.length} ===`);
            const rPag = await lerTabelaLoteriasOnline_(
              pdfRes.paginas[pIdx],
              lay,
              (pct, msg) => {
                progBar.style.width = Math.min(96, pct) + '%';
                progTxt.textContent = `${prefixoLote}${tagPag}${msg}`;
              },
              logsOcr
            );

            rPag.jogos.forEach(j => jogosAcum.push(j));
            if (rPag.concursoInicio) {
              const n1 = parseInt(rPag.concursoInicio, 10);
              const n2 = parseInt(rPag.concursoFim || rPag.concursoInicio, 10);
              if (!isNaN(n1) && n1 < minIni) minIni = n1;
              if (!isNaN(n2) && n2 > maxFim) maxFim = n2;
            }
            if (rPag.valorResumo !== null) {
              valorResumoFinal = rPag.valorResumo;
            } else if (rPag.somaCol4 !== null) {
              somaCol4Total = Number((somaCol4Total + rPag.somaCol4).toFixed(2));
              temSomaCol4 = true;
            }
            if (!dataFinal && rPag.dataBilhete) {
              dataFinal = rPag.dataBilhete;
              dataRawFinal = rPag.dataBilheteRaw || rPag.dataBilhete;
            }
          }

          const concFinal = (minIni < Infinity && maxFim >= minIni && (maxFim - minIni) < 50)
            ? montarFaixaConcursosOnline_(minIni, maxFim)
            : { concursoInicio: '', concursoFim: '', concursos: [], concursoDisplay: '' };

          resultado = {
            jogos: jogosAcum,
            concursoInicio: concFinal.concursoInicio,
            concursoFim: concFinal.concursoFim,
            concursos: concFinal.concursos,
            concursoDisplay: concFinal.concursoDisplay,
            valorTotal: valorResumoFinal !== null ? valorResumoFinal : (temSomaCol4 ? somaCol4Total : null),
            dataBilhete: dataFinal,
            dataBilheteRaw: dataRawFinal
          };
          progBar.style.width = '96%';
        } else {
          fonteImagem = pdfRes.canvas;
        }
      } else {
        fonteImagem = pdfRes.canvas;
      }
    }

    if (!resultado) {
      // Também detecta print/imagem de tela do Loterias Online Caixa antes do fluxo de bilhete térmico
      if (!(fonteImagem instanceof HTMLCanvasElement)) {
        const imgOrigCanvas = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              const maxW = 2400;
              const esc = img.width > maxW ? (maxW / img.width) : 1;
              const cv = document.createElement('canvas');
              cv.width = Math.round(img.width * esc);
              cv.height = Math.round(img.height * esc);
              cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, cv.width, cv.height);
              resolve(cv);
            };
            img.onerror = () => reject(new Error('Não foi possível abrir a imagem do bilhete.'));
            img.src = reader.result;
          };
          reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
          reader.readAsDataURL(fonteImagem);
        });
        const layImgOnline = detectarTabelaLoteriasOnline_(imgOrigCanvas);
        if (layImgOnline) {
          resultado = await lerTabelaLoteriasOnline_(
            imgOrigCanvas,
            layImgOnline,
            (pct, msg) => {
              progBar.style.width = Math.min(96, pct) + '%';
              progTxt.textContent = `${prefixoLote}${msg}`;
            },
            logsOcr
          );
          progBar.style.width = '96%';
        } else {
          fonteImagem = imgOrigCanvas;
        }
      }
    }

    if (!resultado) {
      const baseCanvas = await carregarImagemEmCanvasBase(fonteImagem);
      const { gray, w, h } = extrairCinzaSemMarcaAzul(baseCanvas);
      const bw = binarizarBradley(gray, w, h, 0.88);
      const { px0, px1 } = detectarLimitesPapelX(gray, w, h);
      const pw = px1 - px0 + 1;
      const tracejadas = detectarLinhasTracejadasBilhete(bw, w, h, px0, px1);

      logsOcr.push(`Dimensões: ${w}x${h} | Papel X: ${px0}..${px1} | Linhas tracejadas: ${tracejadas.length}`);
      let complementarComOCRCompleto = false;

      // MODO 1 (PRECISÃO MÁXIMA): Bilhete físico Caixa com linhas tracejadas separando os jogos
      if (tracejadas.length >= 2) {
        const dashXs1 = tracejadas.map(t => t.x1).sort((a, b) => a - b);
        const dashXs2 = tracejadas.map(t => t.x2).sort((a, b) => a - b);
        const dashX1 = dashXs1[Math.floor(dashXs1.length / 2)];
        const dashX2 = dashXs2[Math.floor(dashXs2.length / 2)];

        // Faixas entre tracejados consecutivos com altura plausível para 1 jogo (1 a 3 linhas de dezenas)
        const faixasJogos = [];
        for (let i = 0; i < tracejadas.length - 1; i++) {
          const gy1 = tracejadas[i].y2 + 3;
          const gy2 = tracejadas[i + 1].y1 - 3;
          const gh = gy2 - gy1 + 1;
          if (gh >= Math.max(24, h * 0.022) && gh <= h * 0.24) {
            faixasJogos.push({ y1: gy1, y2: gy2 });
          }
        }

        const jogosLidos = [];
        const totalEtapas = faixasJogos.length + 2;
        let etapaAtual = 0;

        for (let i = 0; i < faixasJogos.length; i++) {
          etapaAtual++;
          progBar.style.width = Math.round(15 + (etapaAtual / totalEtapas) * 70) + '%';
          progTxt.textContent = `Lendo Jogo ${i + 1} de ${faixasJogos.length} (limpando zeros cortados)...`;

          const faixa = faixasJogos[i];
          // Exclui letras A/B/C e bordas azuis; a margem vertical absorve a inclinação do papel.
          const leitura = await lerDezenasDaFaixaBilhete(
            bw, w, h, baseCanvas,
            dashX1 - 6, faixa.y1, dashX2 + 6, faixa.y2
          );
          const txtJogo = leitura.texto || '';
          const dezenas = leitura.dezenas;

          logsOcr.push(`Jogo #${i + 1} (y=${faixa.y1}..${faixa.y2}, Ø limpos=${leitura.zerosLimpos}, ${leitura.modo}): "${txtJogo.trim()}" => [${dezenas.join(' ')}]`);
          if (dezenas.length >= 6) {
            jogosLidos.push(dezenas);
          }
        }

        // Faixa do rodapé (logo abaixo do último tracejado: CONC, ATÉ, DATA e TOTAL R$)
        etapaAtual++;
        progBar.style.width = Math.round(15 + (etapaAtual / totalEtapas) * 70) + '%';
        progTxt.textContent = 'Lendo concurso, data e valor total...';

        const ultimoDash = tracejadas[tracejadas.length - 1];
        const footerY1 = ultimoDash.y2 + 3;
        const footerY2 = Math.min(h - 1, ultimoDash.y2 + Math.round(h * 0.24));
        const footerX1 = px0 + Math.floor(pw * 0.05);
        const footerX2 = px1 - Math.floor(pw * 0.05);

        const recorteFooter = montarCanvasRecorteLimpo(bw, w, h, footerX1, footerY1, footerX2, footerY2, false);
        const txtFooter = await rodarTesseractBilhete(recorteFooter.canvas, { psm: '6' });
        logsOcr.push(`--- RODAPÉ (Ø limpos=${recorteFooter.zerosLimpos}) ---\n${txtFooter.trim()}`);

        let conc = extrairConcursosBilheteLocal(txtFooter);
        let valorTotal = extrairValorTotalBilheteLocal(txtFooter);
        let dataInfo = normalizarDataBilheteCaixa(txtFooter);

        // Se faltou concurso, valor ou data no rodapé, tenta contraste suave no rodapé + cabeçalho acima do 1º tracejado
        if (!conc.concursoInicio || valorTotal === null) {
          const softFooter = gerarCanvasContrasteSuaveRecorte(baseCanvas, footerX1, footerY1, footerX2, footerY2);
          const txtFooterSoft = await rodarTesseractBilhete(softFooter, { psm: '6' });
          logsOcr.push(`--- RODAPÉ (soft) ---\n${txtFooterSoft.trim()}`);

          if (!conc.concursoInicio) conc = extrairConcursosBilheteLocal(txtFooterSoft);
          if (valorTotal === null) valorTotal = extrairValorTotalBilheteLocal(txtFooterSoft);
          if (!dataInfo.data_bilhete) dataInfo = normalizarDataBilheteCaixa(txtFooterSoft);
        }

        if (!conc.concursoInicio || valorTotal === null) {
          const textoFooterEsparso = await rodarTesseractBilhete(recorteFooter.canvas, { psm: '11' });
          logsOcr.push(`--- RODAPÉ (texto esparso) ---\n${textoFooterEsparso.trim()}`);
          if (!conc.concursoInicio) conc = extrairConcursosBilheteLocal(textoFooterEsparso);
          if (valorTotal === null) valorTotal = extrairValorTotalBilheteLocal(textoFooterEsparso);
          if (!dataInfo.data_bilhete) dataInfo = normalizarDataBilheteCaixa(textoFooterEsparso);
        }

        // Em alguns comprovantes o Tesseract separa "CONC" do intervalo e
        // "TOTAL" do preço. Lê os dois lados do rodapé em recortes menores.
        const alturaFooter = Math.max(1, footerY2 - footerY1 + 1);
        if (!conc.concursoInicio) {
          const concY2 = Math.min(footerY2, footerY1 + Math.round(alturaFooter * 0.68));
          const recorteConc = montarCanvasRecorteLimpo(
            bw, w, h, footerX1, footerY1, px0 + Math.floor(pw * 0.82), concY2, false
          );
          const textoConc = await rodarTesseractBilhete(recorteConc.canvas, { psm: '6' });
          logsOcr.push(`--- RODAPÉ CONCURSO ---\n${textoConc.trim()}`);
          conc = extrairConcursosBilheteLocal(textoConc);
        }
        if (valorTotal === null) {
          const valorY1 = Math.min(footerY2, footerY1 + Math.round(alturaFooter * 0.32));
          const recorteValor = montarCanvasRecorteLimpo(
            bw, w, h, px0 + Math.floor(pw * 0.36), valorY1, footerX2, footerY2, false
          );
          const textoValor = await rodarTesseractBilhete(recorteValor.canvas, {
            psm: '6',
            whitelist: 'R$0123456789,. '
          });
          logsOcr.push(`--- RODAPÉ VALOR ---\n${textoValor.trim()}`);
          valorTotal = extrairValorTotalBilheteLocal(textoValor);
        }

        if (!dataInfo.data_bilhete) {
          const primeiroDash = tracejadas[0];
          const headY1 = Math.max(0, primeiroDash.y1 - Math.round(h * 0.10));
          const headY2 = Math.max(headY1 + 10, primeiroDash.y1 - 3);
          const recorteHead = montarCanvasRecorteLimpo(bw, w, h, footerX1, headY1, footerX2, headY2, false);
          const txtHead = await rodarTesseractBilhete(recorteHead.canvas, { psm: '6' });
          logsOcr.push(`--- CABEÇALHO (Ø limpos=${recorteHead.zerosLimpos}) ---\n${txtHead.trim()}`);
          dataInfo = normalizarDataBilheteCaixa(txtHead);

          if (!dataInfo.data_bilhete) {
            const headX2 = px0 + Math.floor(pw * 0.58);
            const headEsquerda = gerarCanvasContrasteSuaveRecorte(baseCanvas, px0, headY1, headX2, headY2);
            const textoData = await rodarTesseractBilhete(headEsquerda, { psm: '7' });
            logsOcr.push(`--- CABEÇALHO DATA (soft/psm7) ---\n${textoData.trim()}`);
            dataInfo = normalizarDataBilheteCaixa(textoData);
          }
        }

        resultado = {
          jogos: jogosLidos,
          concursoInicio: conc.concursoInicio,
          concursoFim: conc.concursoFim,
          concursos: conc.concursos,
          concursoDisplay: conc.concursoDisplay,
          valorTotal,
          dataBilhete: dataInfo.data_bilhete,
          dataBilheteRaw: dataInfo.data_bilhete_raw
        };
        complementarComOCRCompleto = jogosLidos.length < faixasJogos.length;
      }

      // MODO 2 (FALLBACK): se não detectou tracejados (ex.: print digital ou foto sem tracejado)
      if (
        !resultado || resultado.jogos.length === 0 || complementarComOCRCompleto ||
        !resultado.concursoInicio || resultado.valorTotal === null || !resultado.dataBilhete
      ) {
        progBar.style.width = '30%';
        progTxt.textContent = 'Lendo bilhete completo (limpando zeros cortados)...';

        const recorteFull = montarCanvasRecorteLimpo(bw, w, h, px0, 0, px1, h - 1, false);
        const texto1 = await rodarTesseractBilhete(recorteFull.canvas, { psm: '6' }, p => {
          progBar.style.width = Math.round(30 + p * 35) + '%';
          progTxt.textContent = `OCR Completo: ${Math.round(p * 100)}%`;
        });
        logsOcr.push(`--- FALLBACK COMPLETO (Ø limpos=${recorteFull.zerosLimpos}) ---\n${texto1.trim()}`);

        let resFull = parsearBilheteCaixaLocal(texto1);

        if (resFull.jogos.length === 0 || !resFull.concursoInicio || resFull.valorTotal === null || !resFull.dataBilhete) {
          progTxt.textContent = 'Refinando leitura (2/2)...';
          const softFull = gerarCanvasContrasteSuaveRecorte(baseCanvas, px0, 0, px1, h - 1);
          const texto2 = await rodarTesseractBilhete(softFull, { psm: '6' }, p => {
            progBar.style.width = Math.round(65 + p * 30) + '%';
            progTxt.textContent = `Refinando OCR: ${Math.round(p * 100)}%`;
          });
          logsOcr.push(`--- FALLBACK SOFT ---\n${texto2.trim()}`);
          resFull = mesclarResultadosOCR(resFull, parsearBilheteCaixaLocal(texto2));
        }

        if (resFull.jogos.length === 0 || !resFull.concursoInicio || resFull.valorTotal === null || !resFull.dataBilhete) {
          progTxt.textContent = 'Tentando leitura por blocos de texto...';
          const texto3 = await rodarTesseractBilhete(recorteFull.canvas, { psm: '11' }, p => {
            progBar.style.width = Math.round(82 + p * 15) + '%';
            progTxt.textContent = `OCR por blocos: ${Math.round(p * 100)}%`;
          });
          logsOcr.push(`--- FALLBACK BLOCOS (PSM 11) ---\n${texto3.trim()}`);
          resFull = mesclarResultadosOCR(resFull, parsearBilheteCaixaLocal(texto3));
        }

        resultado = resultado ? mesclarResultadosOCR(resultado, resFull) : resFull;
      }
    }

    state.ocrFotosLidas = (Number(state.ocrFotosLidas) || 0) + 1;
    const fotoNum = state.ocrFotosLidas;
    if (!Array.isArray(state.ocrLogsAcumulados)) state.ocrLogsAcumulados = [];
    state.ocrLogsAcumulados.push(`=== FOTO / ARQUIVO #${fotoNum} ===\n` + logsOcr.join('\n\n'));

    document.getElementById('textoBilheteBruto').textContent = state.ocrLogsAcumulados.join('\n\n');
    document.getElementById('detalhesBilheteBruto').classList.remove('hidden');

    // Mescla intervalo de concursos entre múltiplas fotos da mesma rodada (min inicial .. max final)
    if (resultado.concursoInicio) {
      const inpIni = document.getElementById('rodadaConcurso');
      const inpFim = document.getElementById('rodadaConcursoFim');
      const iniAtual = parseInt(String(inpIni?.value || '').replace(/\D/g, ''), 10);
      const fimAtual = parseInt(String(inpFim?.value || '').replace(/\D/g, ''), 10);
      const novoIni = parseInt(resultado.concursoInicio, 10);
      const novoFim = parseInt(resultado.concursoFim || resultado.concursoInicio, 10);

      const finalIni = (!isNaN(iniAtual) && iniAtual > 0) ? Math.min(iniAtual, novoIni) : novoIni;
      const finalFim = (!isNaN(fimAtual) && fimAtual > 0) ? Math.max(fimAtual, novoFim) : novoFim;

      if (inpIni) inpIni.value = String(finalIni);
      if (inpFim) inpFim.value = String(finalFim);
      atualizarPreviewIntervaloConcursos();
    }

    const inpData = document.getElementById('rodadaDataBilhete');
    if (resultado.dataBilhete && inpData && (!inpData.value.trim() || fotoNum === 1)) {
      const dataIso = typeof dataBRParaISO_ === 'function'
        ? dataBRParaISO_(resultado.dataBilhete)
        : resultado.dataBilhete;
      if (dataIso) inpData.value = dataIso;
    }

    // Soma o valor de múltiplos bilhetes lidos para a mesma rodada
    if (resultado.valorTotal !== null) {
      const inpVal = document.getElementById('rodadaValorTotal');
      const atualVal = typeof parseNumeroBR === 'function'
        ? parseNumeroBR(inpVal?.value)
        : (parseFloat(String(inpVal?.value || '').replace(',', '.')) || 0);

      if (fotoNum === 1 && atualVal <= 0) {
        state.ocrValorAcumulado = Number(resultado.valorTotal.toFixed(2));
        if (inpVal) inpVal.value = state.ocrValorAcumulado.toFixed(2).replace('.', ',');
      } else {
        const novoTotal = Number((atualVal + resultado.valorTotal).toFixed(2));
        state.ocrValorAcumulado = Number(((Number(state.ocrValorAcumulado) || 0) + resultado.valorTotal).toFixed(2));
        if (inpVal) inpVal.value = novoTotal.toFixed(2).replace('.', ',');
      }
    }

    const descEl = document.getElementById('rodadaDescricao');
    if (descEl && resultado.concursoInicio) {
      const iniTxt = document.getElementById('rodadaConcurso')?.value || resultado.concursoInicio;
      const fimTxt = document.getElementById('rodadaConcursoFim')?.value || resultado.concursoFim || iniTxt;
      descEl.value = typeof formatarDescricaoRodadaConcursos_ === 'function'
        ? formatarDescricaoRodadaConcursos_(iniTxt, fimTxt)
        : `${iniTxt} a ${fimTxt}`;
    }

    if (resultado.jogos.length > 0) {
      if (typeof importarJogosNoBuilder === 'function') {
        importarJogosNoBuilder('novo', resultado.jogos, false);
      } else {
        const ta = document.getElementById('rodadaJogosTexto');
        const existentes = ta.value.trim();
        const novasLinhas = resultado.jogos.map(j => j.join(' ')).join('\n');
        ta.value = existentes ? `${existentes}\n${novasLinhas}` : novasLinhas;
        atualizarPreviewJogos();
      }
    }

    if (typeof recalcularPreviewRodada === 'function') recalcularPreviewRodada();
    renderizarResumoChipsOCR(resultado);
    renderizarBarraFotosOCR_();

    const faltantes = [];
    if (resultado.jogos.length === 0) faltantes.push('jogos');
    if (!resultado.concursoInicio) faltantes.push('concurso');
    if (resultado.valorTotal === null) faltantes.push('valor total');
    if (!resultado.dataBilhete) faltantes.push('data');

    if (faltantes.length === 0) {
      showMsg(
        'bilheteOcrFeedback',
        `✅ ${prefixoLote}Bilhete #${fotoNum} lido! Você pode adicionar mais fotos nesta mesma rodada ou tocar em qualquer dezena para ajustar.`,
        'ok'
      );
    } else if (resultado.jogos.length > 0 || resultado.concursoInicio || resultado.valorTotal !== null) {
      showMsg(
        'bilheteOcrFeedback',
        `⚠️ ${prefixoLote}Leitura parcial no bilhete #${fotoNum}. Não identificado: <strong>${faltantes.join(', ')}</strong>. Ajuste manualmente ou envie outra foto.`,
        'warn'
      );
    } else {
      showMsg(
        'bilheteOcrFeedback',
        `${prefixoLote}Não foi possível ler o bilhete #${fotoNum}. Tente fotografar mais de perto e sem brilho, ou preencha tocando nos jogos.`,
        'err'
      );
    }
  } catch (err) {
    showMsg('bilheteOcrFeedback', 'Erro na leitura OCR: ' + err.message, 'err');
  } finally {
    progBar.style.width = '100%';
    setTimeout(() => progWrap.classList.add('hidden'), 600);
  }
}

"use strict";

/* ==========================================================================
   PARÂMETROS CLÍNICOS
   Todos os valores usados nos cálculos ficam aqui. Para cadastrar um novo
   anestésico ou vasoconstritor, basta adicionar uma entrada nestes objetos.
   Confira sempre os valores com a bula do produto e a literatura técnica.
   ========================================================================== */

const LIMITES_PESO_KG = {
  minimo: 0, // exclusivo: o peso precisa ser maior que este valor
  maximo: 300
};

const CLASSIFICACOES_ASA = {
  ASA_I: { nome: "ASA I", descricao: "paciente saudável" },
  ASA_II: { nome: "ASA II", descricao: "doença sistêmica leve" },
  ASA_III: { nome: "ASA III", descricao: "doença sistêmica grave" },
  ASA_IV: { nome: "ASA IV", descricao: "ameaça constante à vida" }
};

const ANESTESICOS = {
  lidocaina2: {
    nome: "Lidocaína 2%",
    concentracaoPercentual: 2,
    doseMgKg: 4.4,
    doseMaximaAbsolutaMg: 300,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["adrenalina100000", "adrenalina50000", "adrenalina200000"]
  },
  articaina4: {
    nome: "Articaína 4%",
    concentracaoPercentual: 4,
    doseMgKg: 7,
    doseMaximaAbsolutaMg: 500,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["adrenalina100000", "adrenalina200000"]
  },
  prilocaina3: {
    nome: "Prilocaína 3%",
    concentracaoPercentual: 3,
    doseMgKg: 6,
    doseMaximaAbsolutaMg: 400,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["felipressina"]
  },
  mepivacaina2: {
    nome: "Mepivacaína 2%",
    concentracaoPercentual: 2,
    doseMgKg: 4.4,
    doseMaximaAbsolutaMg: 300,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["adrenalina100000"]
  },
  mepivacaina3: {
    nome: "Mepivacaína 3%",
    concentracaoPercentual: 3,
    doseMgKg: 4.4,
    doseMaximaAbsolutaMg: 300,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["nenhum"]
  },
  bupivacaina05: {
    nome: "Bupivacaína 0,5%",
    concentracaoPercentual: 0.5,
    doseMgKg: 1.3,
    doseMaximaAbsolutaMg: 90,
    volumeTubeteMl: 1.8,
    vasoconstritores: ["adrenalina200000"]
  }
};

// Dose máxima de adrenalina (mg) por classificação ASA.
// Vale para todas as concentrações: o que muda é a quantidade por tubete.
const LIMITE_ADRENALINA_MG_POR_ASA = {
  ASA_I: 0.2,
  ASA_II: 0.2,
  ASA_III: 0.04,
  ASA_IV: 0.04
};

// Concentração 1:X = 1 g em X mL. Ex.: 1:100.000 = 1000 mg / 100.000 mL = 0,01 mg/mL
// limitePorAsa: dose máxima do vasoconstritor por classificação ASA.
// null = nenhum limite específico cadastrado para aquela classificação.
const VASOCONSTRITORES = {
  adrenalina50000: {
    nome: "Adrenalina 1:50.000",
    concentracao: "1:50.000",
    unidade: "mg",
    quantidadePorMl: 0.02,
    limitePorAsa: LIMITE_ADRENALINA_MG_POR_ASA
  },
  adrenalina100000: {
    nome: "Adrenalina 1:100.000",
    concentracao: "1:100.000",
    unidade: "mg",
    quantidadePorMl: 0.01,
    limitePorAsa: LIMITE_ADRENALINA_MG_POR_ASA
  },
  adrenalina200000: {
    nome: "Adrenalina 1:200.000",
    concentracao: "1:200.000",
    unidade: "mg",
    quantidadePorMl: 0.005,
    limitePorAsa: LIMITE_ADRENALINA_MG_POR_ASA
  },
  felipressina: {
    nome: "Felipressina 0,03 UI/mL",
    concentracao: "0,03 UI/mL",
    unidade: "UI",
    quantidadePorMl: 0.03,
    limitePorAsa: {
      ASA_I: null,
      ASA_II: null,
      ASA_III: 0.27,
      ASA_IV: 0.27
    }
  },
  // Para apresentações sem vasoconstritor: só o anestésico limita o cálculo.
  nenhum: {
    nome: "Sem vasoconstritor",
    ausente: true,
    quantidadePorMl: 0,
    limitePorAsa: {
      ASA_I: null,
      ASA_II: null,
      ASA_III: null,
      ASA_IV: null
    }
  }
};

/* ==========================================================================
   FORMATAÇÃO
   ========================================================================== */

function formatarNumero(valor, casasDecimais = 2) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: casasDecimais
  }).format(valor);
}

/* ==========================================================================
   CÁLCULOS
   Funções puras: recebem valores e devolvem resultados, sem tocar na página.
   ========================================================================== */

// Concentração em %: 1% = 1 g em 100 mL = 10 mg/mL
function calcularMgPorMl(concentracaoPercentual) {
  return concentracaoPercentual * 10;
}

function calcularDoseMaxima(pesoKg, anestesico) {
  const dosePeloPeso = pesoKg * anestesico.doseMgKg;
  const doseMaxima = Math.min(dosePeloPeso, anestesico.doseMaximaAbsolutaMg);

  return {
    dosePeloPeso,
    tetoAbsoluto: anestesico.doseMaximaAbsolutaMg,
    doseMaxima,
    limitadaPeloTeto: dosePeloPeso > anestesico.doseMaximaAbsolutaMg
  };
}

function calcularMgPorTubete(mgPorMl, volumeTubeteMl) {
  return mgPorMl * volumeTubeteMl;
}

// A pequena tolerância evita que erros de ponto flutuante
// (ex.: 1,9999999 em vez de 2) descontem um tubete inteiro.
function arredondarParaBaixo(valor) {
  return Math.floor(valor + 1e-9);
}

function calcularLimiteTubetes(doseMaxima, quantidadePorTubete) {
  const limiteMatematico = doseMaxima / quantidadePorTubete;

  return {
    limiteMatematico,
    limiteInteiro: arredondarParaBaixo(limiteMatematico)
  };
}

function calcularLimiteVasoconstritor(vasoconstritor, asa, volumeTubeteMl) {
  const quantidadePorTubete = vasoconstritor.quantidadePorMl * volumeTubeteMl;
  const doseMaxima = vasoconstritor.limitePorAsa[asa];

  if (doseMaxima === null) {
    return { quantidadePorTubete, doseMaxima, possuiLimite: false };
  }

  return {
    quantidadePorTubete,
    doseMaxima,
    possuiLimite: true,
    ...calcularLimiteTubetes(doseMaxima, quantidadePorTubete)
  };
}

function calcularResultadoFinal(limiteAnestesico, limiteVasoconstritor) {
  if (!limiteVasoconstritor.possuiLimite) {
    return { limiteFinal: limiteAnestesico, fatorLimitante: "anestesico" };
  }

  const limiteVaso = limiteVasoconstritor.limiteInteiro;
  let fatorLimitante = "empate";
  if (limiteAnestesico < limiteVaso) fatorLimitante = "anestesico";
  if (limiteVaso < limiteAnestesico) fatorLimitante = "vasoconstritor";

  return { limiteFinal: Math.min(limiteAnestesico, limiteVaso), fatorLimitante };
}

function calcular(dados) {
  const anestesico = ANESTESICOS[dados.anestesicoId];
  const vasoconstritor = VASOCONSTRITORES[dados.vasoconstritorId];

  const mgPorMl = calcularMgPorMl(anestesico.concentracaoPercentual);
  const dose = calcularDoseMaxima(dados.pesoKg, anestesico);
  const mgPorTubete = calcularMgPorTubete(mgPorMl, anestesico.volumeTubeteMl);
  const tubetesAnestesico = calcularLimiteTubetes(dose.doseMaxima, mgPorTubete);
  const vaso = calcularLimiteVasoconstritor(vasoconstritor, dados.asa, anestesico.volumeTubeteMl);
  const final = calcularResultadoFinal(tubetesAnestesico.limiteInteiro, vaso);

  return { dados, anestesico, vasoconstritor, mgPorMl, dose, mgPorTubete, tubetesAnestesico, vaso, final };
}

/* ==========================================================================
   VALIDAÇÃO
   ========================================================================== */

// Aceita vírgula ou ponto como separador decimal ("72,5" ou "72.5").
function lerPeso(texto) {
  const normalizado = texto.trim().replace(",", ".");
  if (normalizado === "" || !/^-?\d+(\.\d+)?$/.test(normalizado)) return NaN;
  return Number(normalizado);
}

function validarEntradas(valores) {
  const erros = {};
  const textoPeso = valores.pesoTexto.trim();
  const pesoKg = lerPeso(textoPeso);

  if (textoPeso === "") {
    erros.peso = "Informe o peso do paciente em quilogramas.";
  } else if (Number.isNaN(pesoKg)) {
    erros.peso = "Use apenas números no peso, por exemplo 70 ou 72,5.";
  } else if (pesoKg <= LIMITES_PESO_KG.minimo) {
    erros.peso = "O peso precisa ser maior que zero.";
  } else if (pesoKg > LIMITES_PESO_KG.maximo) {
    erros.peso = `Informe um peso de até ${formatarNumero(LIMITES_PESO_KG.maximo)} kg.`;
  }

  if (!CLASSIFICACOES_ASA[valores.asa]) {
    erros.asa = "Selecione a classificação ASA do paciente.";
  }

  const anestesico = ANESTESICOS[valores.anestesicoId];
  if (!anestesico) {
    erros.anestesico = "Selecione um anestésico da lista.";
  }

  const vasoconstritor = VASOCONSTRITORES[valores.vasoconstritorId];
  if (!vasoconstritor) {
    erros.vasoconstritor = "Selecione um vasoconstritor da lista.";
  } else if (anestesico && !anestesico.vasoconstritores.includes(valores.vasoconstritorId)) {
    erros.vasoconstritor = `Este vasoconstritor não está cadastrado para ${anestesico.nome}.`;
  } else if (!(valores.asa in vasoconstritor.limitePorAsa)) {
    erros.vasoconstritor = "Não há limite configurado para esta classificação ASA.";
  }

  return {
    valido: Object.keys(erros).length === 0,
    erros,
    dados: {
      pesoKg,
      asa: valores.asa,
      anestesicoId: valores.anestesicoId,
      vasoconstritorId: valores.vasoconstritorId
    }
  };
}

/* ==========================================================================
   INTERFACE
   ========================================================================== */


const elementos = {
  formulario: document.getElementById("formulario"),
  peso: document.getElementById("peso"),
  asa: document.getElementById("asa"),
  anestesico: document.getElementById("anestesico"),
  vasoconstritor: document.getElementById("vasoconstritor"),
  infoAsa: document.getElementById("info-asa"),
  infoAnestesico: document.getElementById("info-anestesico"),
  infoVasoconstritor: document.getElementById("info-vasoconstritor"),
  resultado: document.getElementById("resultado"),
  conteudoResultado: document.getElementById("conteudo-resultado"),
  avisoDesatualizado: document.getElementById("aviso-desatualizado"),
  anuncio: document.getElementById("anuncio"),
  barra: document.getElementById("barra-resultado"),
  barraTexto: document.getElementById("barra-texto"),
  barraBotao: document.getElementById("barra-botao")
};

const conteudoInicialResultado = elementos.conteudoResultado.innerHTML;
let ultimoResultado = null;
let resultadoVisivel = false;

function preencherOpcoes(select, itens, rotulo) {
  select.innerHTML = Object.entries(itens)
    .map(([id, item]) => `<option value="${id}">${rotulo(item)}</option>`)
    .join("");
}

function preencherVasoconstritores() {
  const anestesico = ANESTESICOS[elementos.anestesico.value];
  const selecionado = elementos.vasoconstritor.value;
  const idsDoAnestesico = anestesico ? anestesico.vasoconstritores : [];
  const disponiveis = {};

  // Mantém a ordem de VASOCONSTRITORES na lista; o primeiro do anestésico é o padrão.
  Object.keys(VASOCONSTRITORES).forEach((id) => {
    if (idsDoAnestesico.includes(id)) disponiveis[id] = VASOCONSTRITORES[id];
  });

  preencherOpcoes(elementos.vasoconstritor, disponiveis, (vaso) => vaso.nome);
  const padrao = idsDoAnestesico.find((id) => disponiveis[id]);
  elementos.vasoconstritor.value = disponiveis[selecionado] ? selecionado : padrao ?? "";
}

function juntarParametros(partes) {
  return partes.map((parte) => `<span>${parte}</span>`).join("");
}

function renderizarInfoAnestesico() {
  const anestesico = ANESTESICOS[elementos.anestesico.value];
  elementos.infoAnestesico.innerHTML = anestesico
    ? juntarParametros([
      `${formatarNumero(anestesico.doseMgKg)} mg/kg`,
      `teto ${formatarNumero(anestesico.doseMaximaAbsolutaMg)} mg`,
      `${formatarNumero(calcularMgPorMl(anestesico.concentracaoPercentual))} mg/mL`,
      `tubete ${formatarNumero(anestesico.volumeTubeteMl)} mL`
    ])
    : "";
}

function renderizarInfoVasoconstritor() {
  const anestesico = ANESTESICOS[elementos.anestesico.value];
  const vaso = VASOCONSTRITORES[elementos.vasoconstritor.value];
  const asa = CLASSIFICACOES_ASA[elementos.asa.value];
  if (!anestesico || !vaso || !asa) {
    elementos.infoVasoconstritor.innerHTML = "";
    return;
  }

  if (vaso.ausente) {
    elementos.infoVasoconstritor.innerHTML = juntarParametros(["sem limite de vasoconstritor a calcular"]);
    return;
  }

  const porTubete = vaso.quantidadePorMl * anestesico.volumeTubeteMl;
  const limite = vaso.limitePorAsa[elementos.asa.value];

  elementos.infoVasoconstritor.innerHTML = juntarParametros([
    `${formatarNumero(porTubete, 3)} ${vaso.unidade}/tubete`,
    limite === null
      ? `sem limite cadastrado para ${asa.nome}`
      : `limite ${formatarNumero(limite, 3)} ${vaso.unidade} (${asa.nome})`
  ]);
}

function renderizarInfoAsa() {
  const asa = CLASSIFICACOES_ASA[elementos.asa.value];
  elementos.infoAsa.textContent = asa ? `${asa.nome}: ${asa.descricao}` : "";
}

function atualizarInformacoes() {
  renderizarInfoAsa();
  renderizarInfoAnestesico();
  renderizarInfoVasoconstritor();
}

// Limpar antes de escrever garante que o leitor de tela anuncie mesmo textos repetidos.
function anunciar(texto) {
  elementos.anuncio.textContent = "";
  setTimeout(() => {
    elementos.anuncio.textContent = texto;
  }, 50);
}

/* --- Erros de validação ------------------------------------------------- */

const camposValidados = {
  peso: elementos.peso,
  asa: elementos.asa,
  anestesico: elementos.anestesico,
  vasoconstritor: elementos.vasoconstritor
};

function mostrarErro(nomeCampo, mensagem) {
  const campo = camposValidados[nomeCampo];
  const erro = document.getElementById(`erro-${nomeCampo}`);
  campo.setAttribute("aria-invalid", "true");
  erro.textContent = mensagem;
  erro.hidden = false;
}

function limparErro(nomeCampo) {
  const campo = camposValidados[nomeCampo];
  const erro = document.getElementById(`erro-${nomeCampo}`);
  campo.removeAttribute("aria-invalid");
  erro.textContent = "";
  erro.hidden = true;
}

function limparErros() {
  Object.keys(camposValidados).forEach(limparErro);
}

/* --- Resultado ------------------------------------------------------------ */

const NOMES_FATOR = {
  anestesico: "anestésico local",
  vasoconstritor: "vasoconstritor",
  empate: "anestésico local e vasoconstritor (empate)"
};

function unidadeTubetes(quantidade) {
  return quantidade === 1 ? "tubete" : "tubetes";
}

// Uma linha da resolução: rótulo | expressão | = | resultado
function equacao(rotulo, expressao, resultado, destaque = false) {
  return `
    <div class="equacao${destaque ? " e-destaque" : ""}">
      <span class="eq-rotulo">${rotulo}</span>
      <span class="eq-expressao">${expressao}</span>
      <span class="eq-igual" aria-hidden="true">=</span>
      <span class="eq-resultado"><span class="sr-only">igual a </span>${resultado}</span>
    </div>`;
}

function passo(titulo, equacoes, nota = "") {
  return `
    <li class="passo">
      <h4>${titulo}</h4>
      <div class="equacoes">${equacoes.join("")}</div>
      ${nota ? `<p class="nota">${nota}</p>` : ""}
    </li>`;
}

function renderizarPassoDose(r) {
  const { dose, anestesico, dados } = r;
  const pesoMg = `${formatarNumero(dose.dosePeloPeso)} mg`;
  const teto = `${formatarNumero(dose.tetoAbsoluto)} mg`;
  const nota = dose.limitadaPeloTeto
    ? `O teto absoluto da ${anestesico.nome} é ${teto}. Como ${pesoMg} ultrapassa o teto, vale o teto.`
    : `O teto absoluto da ${anestesico.nome} é ${teto}. Como ${pesoMg} fica abaixo do teto, vale a dose pelo peso.`;

  return passo("Dose máxima do anestésico", [
    equacao("Dose pelo peso", `${formatarNumero(dados.pesoKg)} kg × ${formatarNumero(anestesico.doseMgKg)} mg/kg`, pesoMg),
    equacao("Dose máxima considerada", `menor(${pesoMg}; ${teto})`, `${formatarNumero(dose.doseMaxima)} mg`, true)
  ], nota);
}

function renderizarPassoTubete(r) {
  const { anestesico, mgPorMl, mgPorTubete, dose, tubetesAnestesico } = r;
  const percentual = formatarNumero(anestesico.concentracaoPercentual);
  const limiteMatematico = formatarNumero(tubetesAnestesico.limiteMatematico);

  return passo("Limite pelo anestésico", [
    equacao("Concentração", `${percentual}% = ${percentual} g/100 mL`, `${formatarNumero(mgPorMl)} mg/mL`),
    equacao("Quantidade por tubete", `${formatarNumero(mgPorMl)} mg/mL × ${formatarNumero(anestesico.volumeTubeteMl)} mL`, `${formatarNumero(mgPorTubete)} mg`),
    equacao("Limite matemático", `${formatarNumero(dose.doseMaxima)} mg ÷ ${formatarNumero(mgPorTubete)} mg`, `${limiteMatematico} tubetes`),
    equacao("Máximo inteiro", `⌊${limiteMatematico}⌋`, `${formatarNumero(tubetesAnestesico.limiteInteiro)} ${unidadeTubetes(tubetesAnestesico.limiteInteiro)}`, true)
  ], "⌊ ⌋ indica arredondar para baixo: não se considera fração de tubete.");
}

function renderizarPassoVasoconstritor(r) {
  const { vasoconstritor, vaso, anestesico, dados } = r;
  if (vasoconstritor.ausente) {
    return passo("Limite pelo vasoconstritor", [],
      "Apresentação sem vasoconstritor: não há limite a calcular. O resultado depende só do anestésico local.");
  }

  const unidade = vasoconstritor.unidade;
  const asa = CLASSIFICACOES_ASA[dados.asa].nome;
  const porMl = `${formatarNumero(vasoconstritor.quantidadePorMl, 3)} ${unidade}/mL`;
  const porTubete = `${formatarNumero(vaso.quantidadePorTubete, 3)} ${unidade}`;

  const equacoes = [];
  if (vasoconstritor.concentracao !== porMl) {
    equacoes.push(equacao("Concentração", vasoconstritor.concentracao, porMl));
  }
  equacoes.push(equacao("Quantidade por tubete", `${porMl} × ${formatarNumero(anestesico.volumeTubeteMl)} mL`, porTubete));

  if (!vaso.possuiLimite) {
    return passo(`Limite pelo vasoconstritor`, equacoes,
      `Não há limite de ${vasoconstritor.nome} cadastrado para ${asa}. O resultado depende só do anestésico local.`);
  }

  const doseMaxima = `${formatarNumero(vaso.doseMaxima, 3)} ${unidade}`;
  const limiteMatematico = formatarNumero(vaso.limiteMatematico);
  equacoes.push(
    equacao("Limite matemático", `${doseMaxima} ÷ ${porTubete}`, `${limiteMatematico} tubetes`),
    equacao("Máximo inteiro", `⌊${limiteMatematico}⌋`, `${formatarNumero(vaso.limiteInteiro)} ${unidadeTubetes(vaso.limiteInteiro)}`, true)
  );

  return passo("Limite pelo vasoconstritor", equacoes, `Dose máxima cadastrada para ${asa}: ${doseMaxima}.`);
}

function renderizarPassoFinal(r) {
  const { final, tubetesAnestesico, vaso } = r;
  const resultado = `${formatarNumero(final.limiteFinal)} ${unidadeTubetes(final.limiteFinal)}`;
  const expressao = vaso.possuiLimite
    ? `menor(${tubetesAnestesico.limiteInteiro}; ${vaso.limiteInteiro})`
    : "limite pelo anestésico";

  return passo("Limite final", [equacao("Menor limite", expressao, resultado, true)],
    `Fator limitante: <mark>${NOMES_FATOR[final.fatorLimitante]}</mark>.`);
}

function renderizarLimites(r) {
  const { final, tubetesAnestesico, vaso, vasoconstritor } = r;
  const linha = (rotulo, valor, limitante) => `
    <div${limitante ? ' class="e-limitante"' : ""}>
      <dt>${rotulo}${limitante ? ' <span class="tag-limitante">limitante</span>' : ""}</dt>
      <dd>${valor}</dd>
    </div>`;

  const valorVaso = vaso.possuiLimite
    ? `${formatarNumero(vaso.limiteInteiro)} ${unidadeTubetes(vaso.limiteInteiro)}`
    : vasoconstritor.ausente ? "não se aplica" : "sem limite";

  return `
    <dl class="limites">
      ${linha("Pelo anestésico local", `${formatarNumero(tubetesAnestesico.limiteInteiro)} ${unidadeTubetes(tubetesAnestesico.limiteInteiro)}`, final.fatorLimitante !== "vasoconstritor")}
      ${linha("Pelo vasoconstritor", valorVaso, final.fatorLimitante !== "anestesico")}
    </dl>`;
}

function renderizarResultado(r) {
  const { dados, anestesico, vasoconstritor, final } = r;
  const asa = CLASSIFICACOES_ASA[dados.asa];
  const nomeVaso = vasoconstritor.ausente ? "sem vasoconstritor" : `com ${vasoconstritor.nome}`;
  const notaZero = final.limiteFinal === 0
    ? `<p class="nota">A dose máxima calculada não chega a um tubete inteiro de ${formatarNumero(anestesico.volumeTubeteMl)} mL.</p>`
    : "";

  elementos.conteudoResultado.innerHTML = `
    <div class="resposta" id="resposta" tabindex="-1">
      <p class="resposta-contexto">${anestesico.nome} ${nomeVaso} · ${formatarNumero(dados.pesoKg)} kg · ${asa.nome} (${asa.descricao})</p>
      <p class="resposta-valor">
        <span class="resposta-numero">${formatarNumero(final.limiteFinal)}</span>
        <span class="resposta-unidade">${unidadeTubetes(final.limiteFinal)} de ${formatarNumero(anestesico.volumeTubeteMl)} mL</span>
      </p>
      <p class="resposta-fator">Fator limitante: <mark>${NOMES_FATOR[final.fatorLimitante]}</mark></p>
      ${notaZero}
      ${renderizarLimites(r)}
    </div>
    <section class="resolucao" aria-labelledby="titulo-resolucao">
      <h3 id="titulo-resolucao">Resolução passo a passo</h3>
      <ol class="passos">
        ${renderizarPassoDose(r)}
        ${renderizarPassoTubete(r)}
        ${renderizarPassoVasoconstritor(r)}
        ${renderizarPassoFinal(r)}
      </ol>
    </section>`;

  ultimoResultado = r;
  elementos.resultado.classList.add("tem-resultado");
  marcarDesatualizado(false);
}

function textoResumo(r) {
  const { final } = r;
  return `${formatarNumero(final.limiteFinal)} ${unidadeTubetes(final.limiteFinal)} · limitante: ${NOMES_FATOR[final.fatorLimitante]}`;
}

/* --- Barra fixa no celular: mostra o resultado enquanto o usuário edita o formulário --- */

function atualizarBarra() {
  const mostrar = ultimoResultado !== null && !resultadoVisivel;
  elementos.barra.hidden = !mostrar;
  if (!mostrar) return;

  const desatualizado = elementos.resultado.classList.contains("desatualizado");
  elementos.barra.classList.toggle("desatualizado", desatualizado);
  elementos.barraTexto.textContent = desatualizado ? "Dados alterados" : textoResumo(ultimoResultado);
  elementos.barraBotao.textContent = desatualizado ? "Recalcular" : "Ver resolução";
}

function aoClicarBarra() {
  if (elementos.resultado.classList.contains("desatualizado")) {
    elementos.formulario.requestSubmit();
  } else {
    levarAoResultado();
  }
}

function observarResultado() {
  if (!("IntersectionObserver" in window)) return;
  new IntersectionObserver(([entrada]) => {
    resultadoVisivel = entrada.isIntersecting;
    atualizarBarra();
  }, { rootMargin: "0px 0px -30% 0px" }).observe(elementos.resultado);
}

function marcarDesatualizado(desatualizado) {
  elementos.resultado.classList.toggle("desatualizado", desatualizado);
  elementos.avisoDesatualizado.hidden = !desatualizado;
  atualizarBarra();
}

function levarAoResultado() {
  const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const topo = elementos.resultado.getBoundingClientRect().top;

  // No desktop o resultado fica ao lado do formulário; só rola se estiver fora da tela.
  if (topo < 0 || topo > window.innerHeight * 0.5) {
    elementos.resultado.scrollIntoView({ behavior: reduzirMovimento ? "auto" : "smooth", block: "start" });
  }
  const resposta = document.getElementById("resposta");
  if (resposta) resposta.focus({ preventScroll: true });
}

/* --- Eventos ---------------------------------------------------------------- */

function lerValoresDoFormulario() {
  return {
    pesoTexto: elementos.peso.value,
    asa: elementos.asa.value,
    anestesicoId: elementos.anestesico.value,
    vasoconstritorId: elementos.vasoconstritor.value
  };
}

function aoCalcular(evento) {
  evento.preventDefault();
  limparErros();

  const validacao = validarEntradas(lerValoresDoFormulario());
  if (!validacao.valido) {
    const erros = Object.entries(validacao.erros);
    erros.forEach(([campo, mensagem]) => mostrarErro(campo, mensagem));
    camposValidados[erros[0][0]].focus();
    anunciar(`Revise o formulário. ${erros[0][1]}`);
    return;
  }

  const resultado = calcular(validacao.dados);
  renderizarResultado(resultado);
  levarAoResultado();
  anunciar(`Limite final: ${textoResumo(resultado)}.`);
}

function aoAlterarCampo(evento) {
  const nomeCampo = Object.keys(camposValidados).find((nome) => camposValidados[nome] === evento.target);
  if (nomeCampo) limparErro(nomeCampo);

  if (evento.target === elementos.anestesico) preencherVasoconstritores();
  if (evento.target !== elementos.peso) atualizarInformacoes();

  if (elementos.resultado.classList.contains("tem-resultado")) marcarDesatualizado(true);
}

function aoLimpar() {
  // O reset nativo do formulário roda depois deste evento; esperamos ele terminar.
  setTimeout(() => {
    limparErros();
    preencherVasoconstritores();
    atualizarInformacoes();
    elementos.conteudoResultado.innerHTML = conteudoInicialResultado;
    elementos.resultado.classList.remove("tem-resultado");
    ultimoResultado = null;
    marcarDesatualizado(false);
    elementos.peso.focus();
  });
}

function iniciar() {
  preencherOpcoes(elementos.asa, CLASSIFICACOES_ASA, (asa) => asa.nome);
  const anestesicosEmOrdem = Object.fromEntries(
    Object.entries(ANESTESICOS).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }))
  );
  preencherOpcoes(elementos.anestesico, anestesicosEmOrdem, (anestesico) => anestesico.nome);
  preencherVasoconstritores();
  atualizarInformacoes();

  elementos.formulario.addEventListener("submit", aoCalcular);
  elementos.formulario.addEventListener("reset", aoLimpar);
  elementos.formulario.addEventListener("input", aoAlterarCampo);
  elementos.barraBotao.addEventListener("click", aoClicarBarra);
  observarResultado();
}

iniciar();

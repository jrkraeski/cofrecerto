// Calculadora de dividir gastos, edicion en espanol. Mesma conta da versao em portugues
// (calculadora-dividir-contas-da-casa/dividir.js), com textos, moeda e numeros proprios.
// Arquivo independente de ../../calculadora.js de proposito: mexer aqui nao afeta as calculadoras em portugues.
// Tudo em centavos inteiros, para a soma das partes bater com o total.
const $ = id => document.getElementById(id);
const limpa = s => s.replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
const evento = (nome, d) => { if (window.gtag) gtag("event", nome, d); };
const CORES = ["#D9CBF4", "#7FC4A0", "#FFFFFF", "#F2A58E", "#9CC9EE", "#A98BE8"], MAX = 6;

// separadores de milhar e decimal seguem o pais do navegador (Mexico: 1,250.50; Argentina e Espanha: 1.250,50)
const LOCAL = (navigator.languages || [navigator.language]).find(l => /^es\b/i.test(l)) || "es-MX";
const SIMBOLO = { ES: "€", PE: "S/", GT: "Q", CR: "₡", BO: "Bs.", PY: "₲", HN: "L", NI: "C$" };
const regiao = (LOCAL.split("-")[1] || "").toUpperCase();
if (SIMBOLO[regiao]) $("moneda").value = SIMBOLO[regiao];
const fmt = c => new Intl.NumberFormat(LOCAL, { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(c / 100);
const dinero = c => { const s = $("moneda").value; return !s ? fmt(c) : s === "$" ? "$" + fmt(c) : s + " " + fmt(c); };

// aceita "18,000", "18.000", "1,250.50", "1.250,50", "1250.5" e "$ 1250"; vazio vira 0; texto invalido vira null
function centavos(txt) {
  let t = txt.replace(/US\$|C\$|S\/|Bs\.?|[$€₡₲]|\s/gi, "").replace(/^[QL]|[QL]$/gi, "");
  if (!t) return 0;
  if (!/^[\d.,]+$/.test(t)) return null;
  const ponto = t.lastIndexOf("."), virgula = t.lastIndexOf(",");
  if (ponto > -1 && virgula > -1) {              // os dois: o ultimo e o decimal
    const dec = ponto > virgula ? "." : ",", mil = dec === "." ? "," : ".";
    t = t.split(mil).join("").replace(dec, ".");
  } else if (ponto > -1 || virgula > -1) {       // so um: grupos de 3 digitos sao milhar
    const s = ponto > -1 ? "." : ",";
    t = new RegExp("^\\d{1,3}(\\" + s + "\\d{3})+$").test(t) ? t.split(s).join("") : t.replace(s, ".");
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(t) && +t < 1e9 ? Math.round(+t * 100) : null;
}

// reparte um valor segundo os pesos; as sobras de centavo vao para quem tem a maior fracao
function repartir(valor, pesos) {
  const soma = pesos.reduce((a, b) => a + b, 0);
  if (!soma) return pesos.map(() => 0);
  const exato = pesos.map(p => valor * p / soma), r = exato.map(Math.floor);
  let sobra = valor - r.reduce((a, b) => a + b, 0);
  exato.map((e, i) => [e - r[i], i]).sort((a, b) => b[0] - a[0]).slice(0, sobra).forEach(x => r[x[1]]++);
  return r;
}
// menor lista pratica de transferencias: quem mais deve paga quem mais tem a receber
function acertos(saldos) {
  const s = [...saldos], lista = [];
  for (;;) {
    const de = s.indexOf(Math.min(...s)), para = s.indexOf(Math.max(...s)), v = Math.min(-s[de], s[para]);
    if (v <= 0) return lista;
    s[de] += v; s[para] -= v; lista.push([de, para, v]);
  }
}

function incluir(nome = "", renda = "") {
  const f = document.createElement("fieldset");
  f.className = "pessoa";
  f.innerHTML = `<label class="nome">Nombre<input data-c="nome" maxlength="24" value="${nome}"></label>
    <label>Ingreso<input data-c="renda" inputmode="decimal" value="${renda}"></label>
    <label>Ya pagó<input data-c="pago" inputmode="decimal" placeholder="opcional"></label>
    <button type="button" class="tirar" aria-label="Quitar a esta persona">×</button>`;
  $("pessoas").append(f);
  return f;
}

let resumo = "";
function calcular() {
  const linhas = [...$("pessoas").children], campo = (l, c) => l.querySelector(`[data-c=${c}]`).value;
  linhas.forEach(l => l.querySelector(".tirar").hidden = linhas.length < 3);
  $("mais").hidden = linhas.length >= MAX;
  const nomes = linhas.map((l, i) => campo(l, "nome").trim() || "Persona " + (i + 1));
  const total = centavos($("total").value), rendas = linhas.map(l => centavos(campo(l, "renda"))), pagos = linhas.map(l => centavos(campo(l, "pago")));
  const renda = document.querySelector("[name=regra]:checked").value === "renda";
  document.querySelectorAll("#form input").forEach(i => { if (i.dataset.c !== "nome") i.toggleAttribute("aria-invalid", centavos(i.value) === null); });

  const avisar = t => { $("barra").innerHTML = $("partes").innerHTML = ""; $("acerto").textContent = t; $("copiar").hidden = true; resumo = ""; };
  if ([total, ...rendas, ...pagos].includes(null)) return avisar("Uno de los valores no parece un número. Escribe solo números, como 1,250 o 1,250.50.");
  if (!total) return avisar("Escribe el total de gastos del mes para ver la parte de cada quien.");
  const pesos = renda ? rendas : rendas.map(() => 1);
  if (!pesos.some(Boolean)) return avisar("Escribe el ingreso de al menos una persona o elige mitad y mitad.");
  $("copiar").hidden = false;

  const partes = repartir(total, pesos);
  $("barra").innerHTML = partes.map((p, i) => p ? `<span style="--p:${p};--c:${CORES[i]}"></span>` : "").join("");
  const detalhe = partes.map((p, i) => Math.round(p / total * 100) + "% de los gastos" + (rendas[i] ? ", " + Math.round(p / rendas[i] * 100) + "% de su ingreso" : ""));
  $("partes").innerHTML = partes.map((p, i) => `<li style="--c:${CORES[i]}"><i></i><b>${limpa(nomes[i])}</b><strong>${dinero(p)}</strong><small>${detalhe[i]}</small></li>`).join("");

  const pago = pagos.reduce((a, b) => a + b, 0), somaRenda = rendas.reduce((a, b) => a + b, 0);
  let frases = [];
  if (pago > total) frases = [`Los pagos suman ${dinero(pago)}, más que el total de gastos. Revisa los valores.`];
  else if (pago) {
    const devido = repartir(pago, pesos), t = acertos(pagos.map((v, i) => v - devido[i]));
    frases = t.length ? t.map(([d, p, v]) => `<b>${limpa(nomes[d])} le transfiere ${dinero(v)} a ${limpa(nomes[p])}.</b>`) : ["Todo está en orden: nadie le debe nada a nadie."];
    if (pago < total) frases.push(`El ajuste considera los ${dinero(pago)} ya pagados. Faltan ${dinero(total - pago)} en gastos, para dividir de la misma forma.`);
  } else if (somaRenda && total > somaRenda) frases = ["Los gastos son mayores que los ingresos sumados. Ninguna división resuelve eso sola: conviene revisar los gastos."];
  else frases = ["Para ver quién le debe a quién, escribe cuánto pagó ya cada uno."];
  $("acerto").innerHTML = frases.join("<br>");

  const puro = document.createElement("div"); puro.innerHTML = frases.join("\n");
  resumo = `Gastos de la casa: ${dinero(total)}, ${renda ? "divididos según el ingreso" : "mitad y mitad"}\n` + partes.map((p, i) => `${nomes[i]}: ${dinero(p)}`).join("\n")
    + (pago ? "\n" + puro.textContent : "") + "\n\nHecho en https://cofrecerto.com.br/es/calculadora-dividir-gastos/";
}

// copiar o resultado; o Analytics recebe so o nome da calculadora, nunca os valores
const CALC = "dividir_gastos_es";
(b => {
  const rotulo = b.textContent;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(resumo); }
    catch (e) {
      const t = document.createElement("textarea"); t.value = resumo; document.body.append(t); t.select();
      const ok = document.execCommand("copy"); t.remove();
      if (!ok) { b.textContent = "No se pudo copiar en este navegador"; setTimeout(() => b.textContent = rotulo, 4000); return; }
    }
    b.textContent = "Copiado"; evento("copiar_resultado", { calculadora: CALC });
    setTimeout(() => b.textContent = rotulo, 2500);
  });
})($("copiar"));
document.querySelectorAll("[data-planilha]").forEach(a => a.addEventListener("click", () => evento("ver_planilha", { calculadora: CALC, local: a.dataset.planilha })));

// exemplo no formato do pais do visitante
$("total").value = fmt(1800000);
incluir("Lucía", fmt(2200000)); incluir("Diego", fmt(1400000));
let usou = false;
document.querySelector(".conta").addEventListener("input", () => { calcular(); if (!usou) { usou = true; evento("usar_calculadora", { calculadora: CALC }); } });
$("moneda").addEventListener("change", calcular);
$("form").addEventListener("submit", e => e.preventDefault());
$("mais").addEventListener("click", () => { const f = incluir(); calcular(); f.querySelector("input").focus(); });
$("pessoas").addEventListener("click", e => { const b = e.target.closest(".tirar"); if (b) { b.parentNode.remove(); calcular(); $("mais").focus(); } });
calcular();

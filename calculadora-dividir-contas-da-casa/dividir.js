// Divide as contas da casa. Tudo em centavos inteiros, para a soma das partes bater com o total.
const CORES = ["#D9CBF4", "#F5B82E", "#FFFFFF", "#7FC4A0", "#F2A58E", "#9CC9EE"], MAX = 6;
const $ = id => document.getElementById(id);
const reais = c => "R$ " + (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const limpa = s => s.replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
const evento = (nome, d) => { if (window.gtag) gtag("event", nome, d); };

// "3.200,50", "3200.5", "3.200" e "R$ 3200" viram centavos; vazio vira 0; texto invalido vira null
function centavos(txt) {
  let t = txt.replace(/R\$|\s/g, "");
  if (!t) return 0;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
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
  f.innerHTML = `<label class="nome">Nome<input data-c="nome" maxlength="24" value="${nome}"></label>
    <label>Renda (R$)<input data-c="renda" inputmode="decimal" value="${renda}"></label>
    <label>Já pagou (R$)<input data-c="pago" inputmode="decimal" placeholder="opcional"></label>
    <button type="button" class="tirar" aria-label="Tirar esta pessoa">×</button>`;
  $("pessoas").append(f);
  return f;
}

let resumo = "";
function calcular() {
  const linhas = [...$("pessoas").children], campo = (l, c) => l.querySelector(`[data-c=${c}]`).value;
  linhas.forEach(l => l.querySelector(".tirar").hidden = linhas.length < 3);
  $("mais").hidden = linhas.length >= MAX;
  const nomes = linhas.map((l, i) => campo(l, "nome").trim() || "Pessoa " + (i + 1));
  const total = centavos($("total").value), rendas = linhas.map(l => centavos(campo(l, "renda"))), pagos = linhas.map(l => centavos(campo(l, "pago")));
  const renda = document.querySelector("[name=regra]:checked").value === "renda";
  document.querySelectorAll("#form input").forEach(i => { if (i.dataset.c !== "nome") i.toggleAttribute("aria-invalid", centavos(i.value) === null); });

  const avisar = t => { $("barra").innerHTML = $("partes").innerHTML = ""; $("acerto").textContent = t; $("copiar").hidden = true; resumo = ""; };
  if ([total, ...rendas, ...pagos].includes(null)) return avisar("Um dos valores não parece um número. Escreva só números, como 1.250 ou 1.250,50.");
  if (!total) return avisar("Digite o total das contas do mês para ver a parte de cada um.");
  const pesos = renda ? rendas : rendas.map(() => 1);
  if (!pesos.some(Boolean)) return avisar("Digite a renda de pelo menos uma pessoa ou escolha partes iguais.");
  $("copiar").hidden = false;

  const partes = repartir(total, pesos);
  $("barra").innerHTML = partes.map((p, i) => p ? `<span style="--p:${p};--c:${CORES[i]}"></span>` : "").join("");
  const detalhe = partes.map((p, i) => Math.round(p / total * 100) + "% das contas" + (rendas[i] ? ", " + Math.round(p / rendas[i] * 100) + "% da renda" : ""));
  $("partes").innerHTML = partes.map((p, i) => `<li style="--c:${CORES[i]}"><i></i><b>${limpa(nomes[i])}</b><strong>${reais(p)}</strong><small>${detalhe[i]}</small></li>`).join("");

  const pago = pagos.reduce((a, b) => a + b, 0), somaRenda = rendas.reduce((a, b) => a + b, 0);
  let frases = [];
  if (pago > total) frases = [`Os pagamentos somam ${reais(pago)}, mais que o total das contas. Confira os valores.`];
  else if (pago) {
    const devido = repartir(pago, pesos), t = acertos(pagos.map((v, i) => v - devido[i]));
    frases = t.length ? t.map(([d, p, v]) => `<b>${limpa(nomes[d])} transfere ${reais(v)} para ${limpa(nomes[p])}.</b>`) : ["Está tudo certo: ninguém deve nada a ninguém."];
    if (pago < total) frases.push(`O acerto considera os ${reais(pago)} já pagos. Faltam ${reais(total - pago)} em contas, para dividir do mesmo jeito.`);
  } else if (somaRenda && total > somaRenda) frases = ["As contas são maiores que a renda somada. Nenhuma divisão resolve isso sozinha: vale rever os gastos."];
  else frases = ["Para ver quem acerta com quem, preencha quanto cada um já pagou."];
  $("acerto").innerHTML = frases.join("<br>");

  const puro = document.createElement("div"); puro.innerHTML = frases.join("\n");
  resumo = `Contas da casa: ${reais(total)}, ${renda ? "divididas pela renda" : "em partes iguais"}\n` + partes.map((p, i) => `${nomes[i]}: ${reais(p)}`).join("\n")
    + (pago ? "\n" + puro.textContent : "") + "\n\nFeito em https://cofrecerto.com.br/calculadora-dividir-contas-da-casa/";
}

incluir("Ana", "3.200"); incluir("Carlos", "2.600");
let usou = false;
document.querySelector(".conta").addEventListener("input", () => { calcular(); if (!usou) { usou = true; evento("usar_calculadora", { calculadora: "dividir_contas" }); } });
$("form").addEventListener("submit", e => e.preventDefault());
$("mais").addEventListener("click", () => { const f = incluir(); calcular(); f.querySelector("input").focus(); });
$("pessoas").addEventListener("click", e => { const b = e.target.closest(".tirar"); if (b) { b.parentNode.remove(); calcular(); $("mais").focus(); } });
$("copiar").addEventListener("click", async () => {
  const b = $("copiar");
  try { await navigator.clipboard.writeText(resumo); }
  catch (e) {
    const t = document.createElement("textarea"); t.value = resumo; document.body.append(t); t.select();
    const ok = document.execCommand("copy"); t.remove();
    if (!ok) { b.textContent = "Não deu para copiar neste navegador"; setTimeout(() => b.textContent = "Copiar o resultado", 4000); return; }
  }
  b.textContent = "Copiado"; evento("copiar_resultado", { calculadora: "dividir_contas" });
  setTimeout(() => b.textContent = "Copiar o resultado", 2500);
});
document.querySelectorAll("[data-planilha]").forEach(a => a.addEventListener("click", () => evento("ver_planilha", { calculadora: "dividir_contas", local: a.dataset.planilha })));
calcular();

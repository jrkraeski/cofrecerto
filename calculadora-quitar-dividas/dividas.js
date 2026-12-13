// Simula a quitacao das dividas mes a mes (usa ../calculadora.js). Mesma logica da aba Sair das Dividas da planilha.
const CORES = ["#D9CBF4", "#7FC4A0", "#FFFFFF", "#F2A58E", "#9CC9EE", "#A98BE8"], MAX = 6, LIMITE = 480;

// "12,5", "12.5" e "12,5%" viram 0.125; vazio vira 0; texto invalido vira null
function taxa(txt) {
  const t = txt.replace(/[%\s]/g, "").replace(",", ".");
  if (!t) return 0;
  return /^(\d+\.?\d*|\.\d+)$/.test(t) && +t <= 100 ? +t / 100 : null;
}
// a ordem e decidida uma vez, com os valores de hoje
function ordenar(dividas, porJuro) {
  return dividas.map((_, i) => i).sort((a, b) => (porJuro ? dividas[b].juro - dividas[a].juro : dividas[a].saldo - dividas[b].saldo) || a - b);
}
// cada mes: entram os juros, pagam-se as parcelas, e tudo o que sobra do valor mensal vai para a primeira da fila
function simular(dividas, extra, ordem, limite = LIMITE) {
  const saldo = dividas.map(d => d.saldo), fim = dividas.map(() => 0), historia = [[...saldo]];
  const mensal = dividas.reduce((s, d) => s + d.parcela, extra);
  let pago = 0, mes = 0;
  while (saldo.some(Boolean)) {
    if (++mes > limite) return null;
    let resta = mensal;
    const pagar = (i, v) => { saldo[i] -= v; resta -= v; pago += v; };
    dividas.forEach((d, i) => { saldo[i] = Math.round(saldo[i] * (1 + d.juro)); });
    dividas.forEach((d, i) => pagar(i, Math.min(saldo[i], d.parcela)));
    ordem.forEach(i => pagar(i, Math.min(saldo[i], resta)));
    saldo.forEach((s, i) => { if (!s && !fim[i]) fim[i] = mes; });
    historia.push([...saldo]);
  }
  return { meses: mes, pago, juros: pago - dividas.reduce((s, d) => s + d.saldo, 0), fim, historia };
}
// menor valor a mais por mes, em reais inteiros, para terminar dentro do prazo
function extraPara(dividas, ordem, meses) {
  let de = 0, ate = Math.ceil(dividas.reduce((s, d) => s + d.saldo * (1 + d.juro), 0) / 100) + 1;
  while (de < ate) {
    const m = Math.floor((de + ate) / 2);
    if (simular(dividas, m * 100, ordem, meses)) ate = m; else de = m + 1;
  }
  return de * 100;
}

const quando = n => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() + n, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };
const curta = n => quando(n).replace(/^(...).* (\d+)$/, "$1/$2");   // maio de 2028 -> mai/2028
function prazo(n) {
  const a = Math.floor(n / 12), m = n % 12, p = [];
  if (a) p.push(a + (a > 1 ? " anos" : " ano"));
  if (m) p.push(m + (m > 1 ? " meses" : " mês"));
  return p.join(" e ");
}

function incluir(nome = "", saldo = "", juro = "", parcela = "") {
  const f = document.createElement("fieldset");
  f.className = "divida";
  f.innerHTML = `<label class="nome">Dívida<input data-c="nome" maxlength="24" value="${nome}"></label>
    <button type="button" class="tirar" aria-label="Tirar esta dívida">×</button>
    <label>Quanto deve (R$)<input data-c="saldo" inputmode="decimal" value="${saldo}"></label>
    <label>Juros ao mês (%)<input data-c="juro" inputmode="decimal" value="${juro}"></label>
    <label>Parcela (R$)<input data-c="parcela" inputmode="decimal" value="${parcela}"></label>`;
  $("dividas").append(f);
  return f;
}

let resumo = "";
function calcular() {
  const linhas = [...$("dividas").children], campo = (l, c) => l.querySelector(`[data-c=${c}]`);
  linhas.forEach(l => l.querySelector(".tirar").hidden = linhas.length < 2);
  $("mais").hidden = linhas.length >= MAX;
  const ler = (i, f) => { const v = f(i.value); i.toggleAttribute("aria-invalid", v === null); return v; };
  const extra = ler($("extra"), centavos);
  const todas = linhas.map((l, i) => ({ nome: campo(l, "nome").value.trim() || "Dívida " + (i + 1), cor: CORES[i], semJuro: !campo(l, "juro").value.trim(),
    saldo: ler(campo(l, "saldo"), centavos), juro: ler(campo(l, "juro"), taxa), parcela: ler(campo(l, "parcela"), centavos) }));

  const mostrar = (titulo, conta, acerto) => { $("quando").textContent = titulo; $("conta").textContent = conta; $("acerto").innerHTML = acerto.map(f => `<span class="aviso">${f}</span>`).join(""); };
  const limpar = () => { $("queda").innerHTML = $("eixo").innerHTML = $("partes").innerHTML = ""; $("copiar").hidden = true; resumo = ""; };
  if (extra === null || todas.some(d => d.saldo === null || d.parcela === null)) { limpar(); return mostrar("Confira os valores", "Um dos valores não parece um número. Escreva só números, como 1.250 ou 1.250,50.", []); }
  if (todas.some(d => d.juro === null)) { limpar(); return mostrar("Confira os juros", "Escreva os juros ao mês só com números, até 100. Por exemplo: 12,5.", []); }
  const dividas = todas.filter(d => d.saldo);
  if (!dividas.length) { limpar(); return mostrar("Falta o valor da dívida", "Digite quanto você deve hoje para ver quando termina.", []); }
  const mensal = dividas.reduce((s, d) => s + d.parcela, extra);
  if (!mensal) { limpar(); return mostrar("Falta o pagamento", "Digite a parcela ou quanto você consegue pagar por mês.", []); }

  const porJuro = document.querySelector("[name=ordem]:checked").value === "juro";
  const ordem = ordenar(dividas, porJuro), r = simular(dividas, extra, ordem), frases = [];
  const curtas = dividas.filter(d => d.juro && d.parcela <= Math.round(d.saldo * d.juro));
  curtas.forEach(d => frases.push(`<b>${limpa(d.nome)}:</b> só de juros são ${reais(Math.round(d.saldo * d.juro))} por mês${d.parcela ? `, e a parcela é de ${reais(d.parcela)}` : ""}. Só com a parcela, essa dívida não diminui.`));
  const sem = dividas.filter(d => d.semJuro).map(d => limpa(d.nome));
  if (sem.length) frases.push(`Sem os juros de ${sem.join(", ")}, o cálculo considerou zero.`);

  if (!r) {
    limpar();
    return mostrar("Assim a dívida não acaba", `Pagando ${reais(mensal)} por mês, os juros vencem. Para terminar em 5 anos, o valor a mais precisa ser de ${reais(extraPara(dividas, ordem, 60))} por mês. Se não couber, o caminho é negociar juros menores ou um desconto.`, frases);
  }

  const passo = Math.ceil(r.historia.length / 40), colunas = r.historia.filter((_, i) => i % passo === 0), teto = Math.max(...r.historia.map(h => h.reduce((a, b) => a + b, 0)));
  $("queda").innerHTML = colunas.map(h => `<span>${[...ordem].reverse().map(i => h[i] ? `<i style="height:${h[i] / teto * 100}%;background:${dividas[i].cor}"></i>` : "").join("")}</span>`).join("");
  $("eixo").innerHTML = `<span>hoje: ${reais(r.historia[0].reduce((a, b) => a + b, 0))}</span><span>fim</span>`;
  $("partes").innerHTML = ordem.map(i => `<li style="--c:${dividas[i].cor}"><i></i><b>${limpa(dividas[i].nome)}</b><strong>${curta(r.fim[i])}</strong><small>Quitada em ${prazo(r.fim[i])}</small></li>`).join("");
  $("copiar").hidden = false;

  if (extra) {
    const s = simular(dividas, 0, ordem);
    if (!s) frases.push(`<b>Os ${reais(extra)} a mais são o que faz a dívida acabar.</b> Só com as parcelas, ela não termina.`);
    else if (s.meses > r.meses || s.juros > r.juros) frases.push(`<b>Os ${reais(extra)} a mais economizam ${reais(s.juros - r.juros)} em juros</b>${s.meses > r.meses ? ` e adiantam o fim em ${prazo(s.meses - r.meses)}` : ""}.`);
  }
  const meta = r.meses > 60 ? Math.ceil(r.meses / 2) : 12;
  if (r.meses > 12) frases.push(`Para terminar em ${prazo(meta)}, o valor a mais precisa ser de ${reais(extraPara(dividas, ordem, meta))} por mês.`);
  if (dividas.length > 1) {
    const o = simular(dividas, extra, ordenar(dividas, !porJuro)), dif = o ? o.juros - r.juros : 0;
    if (o && Math.abs(dif) >= 100) frases.push(`Pagando ${porJuro ? "a menor dívida" : "o maior juro"} primeiro, você pagaria ${reais(Math.abs(dif))} ${dif > 0 ? "a mais" : "a menos"} em juros.`);
    else if (o) frases.push("Para estas dívidas, as duas ordens custam praticamente o mesmo.");
  }
  mostrar(quando(r.meses), `Você termina em ${prazo(r.meses)}, pagando ${reais(mensal)} por mês. Os juros somam ${reais(r.juros)}.`, frases);

  resumo = `Minhas dívidas acabam em ${quando(r.meses)} (${prazo(r.meses)})\nPor mês: ${reais(mensal)}\nJuros até o fim: ${reais(r.juros)}\n\nOrdem de pagamento:\n`
    + ordem.map((i, k) => `${k + 1}. ${dividas[i].nome}: ${quando(r.fim[i])}`).join("\n") + "\n\nFeito em https://cofrecerto.com.br/calculadora-quitar-dividas/";
}

incluir("Cartão", "4.200", "12,5", "350"); incluir("Cheque especial", "950", "8", "120"); incluir("Empréstimo", "5.200", "3,2", "320");
let usou = false;
document.querySelector(".conta").addEventListener("input", () => { calcular(); if (!usou) { usou = true; evento("usar_calculadora", { calculadora: "quitar_dividas" }); } });
$("form").addEventListener("submit", e => e.preventDefault());
$("mais").addEventListener("click", () => { const f = incluir(); calcular(); f.querySelector("input").focus(); });
$("dividas").addEventListener("click", e => { const b = e.target.closest(".tirar"); if (b) { b.parentNode.remove(); calcular(); $("mais").focus(); } });
ligarBotoes("quitar_dividas", () => resumo);
calcular();

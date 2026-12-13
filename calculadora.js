// Partes comuns das calculadoras gratuitas. Carregar antes do arquivo de cada uma.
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

// botao de copiar e cliques para a planilha; o Analytics recebe so o nome da calculadora, nunca os valores
function ligarBotoes(calculadora, resumo) {
  const b = $("copiar"), rotulo = b.textContent;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(resumo()); }
    catch (e) {
      const t = document.createElement("textarea"); t.value = resumo(); document.body.append(t); t.select();
      const ok = document.execCommand("copy"); t.remove();
      if (!ok) { b.textContent = "Não deu para copiar neste navegador"; setTimeout(() => b.textContent = rotulo, 4000); return; }
    }
    b.textContent = "Copiado"; evento("copiar_resultado", { calculadora });
    setTimeout(() => b.textContent = rotulo, 2500);
  });
  document.querySelectorAll("[data-planilha]").forEach(a => a.addEventListener("click", () => evento("ver_planilha", { calculadora, local: a.dataset.planilha })));
}

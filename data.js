// Plano do dia. O RITMO atualiza este arquivo; o resto fica salvo no aparelho.
window.RITMO = {
  versao: 1,
  data: "2026-12-18",
  atualizado: "18/12 13:40",
  entrega: "",
  entregaHint: "Defina em 1 linha. Ex.: enviar a proposta ao cliente",
  agenda: [
    ["11:55", "13:00", "Foco 1", "foco", "Bloco de concentração na entrega principal do dia. Feche abas paralelas e deixe mensagens para a janela de admin."],
    ["13:00", "13:45", "Almoço • carne vermelha", "comida", "Refeição principal com carne vermelha, carboidrato e vegetais (sem refrigerante)."],
    ["13:45", "14:00", "Caminhada + along. cadeira", "mov", "Caminhada leve para digestão + alongamento unilateral na cadeira (calcanhar apoiado, inclinar pelo quadril, 2×15 s por perna)."],
    ["14:00", "15:30", "Foco 2", "foco", "Segundo bloco profundo para avançar ou fechar a entrega principal. Se terminar antes, puxe uma tarefa secundária."],
    ["15:30", "15:45", "Pausa: flexão + cadeira", "mov", "Levantar do computador: flexão frontal adaptada no chão (sentado na toalha, joelhos semiflexionados, 5 lentas) + alongamento na cadeira (2×15 s/perna). Pare se o puxão voltar."],
    ["15:45", "16:30", "Mensagens / admin", "admin", "Responder mensagens, e-mails e resolver tarefas administrativas agrupadas em uma janela curta."],
    ["16:30", "16:50", "Lanche • ovos", "comida", "Lanche da tarde com ovos (sem aveia e sem whey). Ajuste a quantidade conforme a fome."],
    ["16:50", "17:40", "Foco 3", "foco", "Bloco curto para fechar pendências ou adiantar uma entrega secundária. Primeiro bloco a cortar se o dia apertar."],
    ["17:40", "17:45", "Along. cadeira", "mov", "Pausa rápida antes da academia: alongamento unilateral na cadeira (2×15 s por perna), sem forçar."],
    ["17:50", "19:00", "Musculação", "treino", "Treino na academia do prédio (5 min de deslocamento). Registre séries na aba Treino e retire qualquer exercício que incomode o joelho."],
    ["19:00", "19:30", "Banho", "casa", "Banho pós-treino para desacelerar e trocar de roupa."],
    ["19:30", "20:30", "Preparar + jantar (frango ou ovos)", "comida", "Preparo na Air Fryer ou cooktop (já pode adiantar porções para 2 dias) + jantar leve com frango ou ovos para boa digestão."],
    ["20:30", "21:30", "Leitura / oração / lazer", "descanso", "Tempo livre longe do trabalho: leitura, estudo, reflexão ou oração e descanso."],
    ["22:00", "", "Dormir", "sono", "Encerrar telas e deitar para garantir recuperação e acordar bem na janela de 5h30–6h30."]
  ],
  aperto: "Se apertar: cortar Foco 3 e encurtar admin para 20 min.",
  metas: { kcal: 2700, p: 180, c: 315, g: 80, treinosSemana: 5, treinosMax: 6 },
  habitos: [
    { id: "caminhada", nome: "Caminhada de manhã" },
    { id: "mobilidade", nome: "Mobilidade (10 min)" },
    { id: "cadeira", nome: "Along. na cadeira (2×15 s/perna)" },
    { id: "flexao", nome: "Flexão frontal no chão (5 lentas)" },
    { id: "leitura", nome: "Leitura, estudo ou oração" },
    { id: "sono", nome: "Deitar até 22:00" }
  ],
  // Exercícios citados nas instruções. Rotinas de academia: crie as suas na aba Treino.
  exerciciosBase: ["Barra fixa", "Paralelas", "Elevação de joelhos na barra"],
  avisoJoelho: "Se o joelho doer, tire o exercício que provoca. Se persistir, procure avaliação profissional."
};

// Plano do dia. O RITMO atualiza este arquivo; o resto fica salvo no aparelho.
window.RITMO = {
  versao: 1,
  data: "2026-12-18",
  atualizado: "18/12 13:40",
  entrega: "",
  entregaHint: "Defina em 1 linha. Ex.: enviar a proposta ao cliente",
  agenda: [
    ["11:55", "13:00", "Foco 1", "foco"],
    ["13:00", "13:45", "Almoço • carne vermelha", "comida"],
    ["13:45", "14:00", "Caminhada + along. cadeira", "mov"],
    ["14:00", "15:30", "Foco 2", "foco"],
    ["15:30", "15:45", "Pausa: flexão + cadeira", "mov"],
    ["15:45", "16:30", "Mensagens / admin", "admin"],
    ["16:30", "16:50", "Lanche • ovos", "comida"],
    ["16:50", "17:40", "Foco 3", "foco"],
    ["17:40", "17:45", "Along. cadeira", "mov"],
    ["17:50", "19:00", "Musculação", "treino"],
    ["19:00", "19:30", "Banho", "casa"],
    ["19:30", "20:30", "Preparar + jantar (frango ou ovos)", "comida"],
    ["20:30", "21:30", "Leitura / oração / lazer", "descanso"],
    ["22:00", "", "Dormir", "sono"]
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

// Each topic has an id, a title and a list of questions.
// `answer` is the 0-based index into `options`. Optional `points` per question (default 1).
const TOPICS = [
  {
    id: "stockholm",
    title: "🇸🇪 Stockholm",
    questions: [
      {
        question: "Gamla stan, the old town, is located on which island?",
        options: ["Stadsholmen", "Djurgården", "Södermalm", "Kungsholmen"],
        answer: 0
      },
      {
        question: "Which building hosts the Nobel Prize banquet every December?",
        options: ["The Royal Palace", "Stockholm City Hall (Stadshuset)", "The Opera House", "Nordiska museet"],
        answer: 1
      },
      {
        question: "In which year did the warship Vasa sink on her maiden voyage?",
        options: ["1523", "1700", "1628", "1789"],
        answer: 2
      },
      {
        question: "The Stockholm metro is often called the world's longest what?",
        options: ["Tunnel", "Art exhibition", "Escalator", "Railway"],
        answer: 1
      },
      {
        question: "Central Stockholm is spread over roughly how many islands?",
        options: ["7", "14", "30", "100"],
        answer: 1
      },
      {
        question: "Which amusement park is on Djurgården?",
        options: ["Liseberg", "Tivoli", "Gröna Lund", "Kolmården"],
        answer: 2
      },
      {
        question: "Stockholm sits where Lake Mälaren meets which sea?",
        options: ["North Sea", "Kattegat", "Gulf of Bothnia", "Baltic Sea"],
        answer: 3
      },
      {
        question: "What does the nickname \"SoFo\" stand for, and which district is it in?",
        options: ["South of Folkungagatan, Södermalm", "South of Fleminggatan, Vasastan", "Sofia Forest, Östermalm", "Sveavägen Old Town, Norrmalm"],
        answer: 0
      },
      {
        question: "ABBA The Museum is on which island?",
        options: ["Lidingö", "Djurgården", "Kungsholmen", "Skeppsholmen"],
        answer: 1
      },
      {
        question: "What is the narrowest alley in Gamla stan, about 90 cm wide, called?",
        options: ["Västerlånggatan", "Stora Nygatan", "Prästgatan", "Mårten Trotzigs gränd"],
        answer: 3
      }
    ]
  }
];

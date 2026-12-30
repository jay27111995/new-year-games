// Each topic has an id, a title and a list of questions.
// Set `shuffle: true` on a topic to randomise the question order each time it starts.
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
  },
  {
    id: "songs",
    title: "🎵 Tamil & Hindi movie songs",
    shuffle: true,
    questions: [
      {
        question: "\"Why This Kolaveri Di\" is from which Tamil film?",
        options: ["3", "Maryan", "Velaiyilla Pattadhari", "Mayakkam Enna"],
        answer: 0
      },
      {
        question: "\"Chaiyya Chaiyya\" is from which Hindi film?",
        options: ["Roja", "Bombay", "Dil Se..", "Taal"],
        answer: 2
      },
      {
        question: "\"Vaathi Coming\" is from which Vijay film?",
        options: ["Bigil", "Master", "Beast", "Leo"],
        answer: 1
      },
      {
        question: "\"Tum Hi Ho\" is from which Hindi film?",
        options: ["Ek Villain", "Barfi!", "Aashiqui 2", "Yeh Jawaani Hai Deewani"],
        answer: 2
      },
      {
        question: "\"Rowdy Baby\" is from which Tamil film?",
        options: ["Maari", "Maari 2", "Anegan", "Vada Chennai"],
        answer: 1
      },
      {
        question: "Who sang the title song of \"Kal Ho Naa Ho\"?",
        options: ["Sonu Nigam", "Shaan", "Kumar Sanu", "Udit Narayan"],
        answer: 0
      },
      {
        question: "\"Arabic Kuthu\" is from which Tamil film?",
        options: ["Master", "Varisu", "Doctor", "Beast"],
        answer: 3
      },
      {
        question: "\"Kabira\" is from which Hindi film?",
        options: ["Rockstar", "Yeh Jawaani Hai Deewani", "Tamasha", "Wake Up Sid"],
        answer: 1
      },
      {
        question: "\"Munbe Vaa\" is from which Tamil film?",
        options: ["Vaaranam Aayiram", "Alaipayuthey", "Sillunu Oru Kaadhal", "Kadhal"],
        answer: 2
      },
      {
        question: "\"Jai Ho\" won the Oscar for Best Original Song. Which film is it from?",
        options: ["Slumdog Millionaire", "Lagaan", "Rang De Basanti", "Taare Zameen Par"],
        answer: 0
      },
      {
        question: "Which composer made his film debut with the Tamil film Roja (1992)?",
        options: ["Ilaiyaraaja", "Harris Jayaraj", "Yuvan Shankar Raja", "A. R. Rahman"],
        answer: 3
      },
      {
        question: "\"Gerua\" is from which Hindi film?",
        options: ["Chennai Express", "Dilwale", "Happy New Year", "Om Shanti Om"],
        answer: 1
      },
      {
        question: "Which composer is known as \"Isaignani\"?",
        options: ["Deva", "A. R. Rahman", "Ilaiyaraaja", "Vidyasagar"],
        answer: 2
      },
      {
        question: "\"Kajra Re\" is from which Hindi film?",
        options: ["Don", "Dhoom 2", "Kabhi Alvida Naa Kehna", "Bunty Aur Babli"],
        answer: 3
      }
    ]
  }
];

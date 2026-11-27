(function () {
  const MORSE_DICT = {
    A: ".-",
    B: "-...",
    C: "-.-.",
    D: "-..",
    E: ".",
    F: "..-.",
    G: "--.",
    H: "....",
    I: "..",
    J: ".---",
    K: "-.-",
    L: ".-..",
    M: "--",
    N: "-.",
    O: "---",
    P: ".--.",
    Q: "--.-",
    R: ".-.",
    S: "...",
    T: "-",
    U: "..-",
    V: "...-",
    W: ".--",
    X: "-..-",
    Y: "-.--",
    Z: "--..",
    "0": "-----",
    "1": ".----",
    "2": "..---",
    "3": "...--",
    "4": "....-",
    "5": ".....",
    "6": "-....",
    "7": "--...",
    "8": "---..",
    "9": "----.",
    ".": ".-.-.-",
    ",": "--..--",
    "?": "..--..",
    "!": "-.-.--",
    "/": "-..-.",
    "-": "-....-",
    "(": "-.--.",
    ")": "-.--.-",
    "@": ".--.-.",
    ":": "---...",
    "=": "-...-"
  };

  const REVERSE_DICT = Object.fromEntries(
    Object.entries(MORSE_DICT).map(([char, code]) => [code, char])
  );

  const MNEMONICS_PT = {
    A: "A-môr (curto + longo)",
    B: "Bê-la-ca-sa (longo + 3 curtos)",
    C: "Co-ca-co-la (alternado)",
    D: "Dá-di-di (Drácula)",
    E: "É (o mais curto de todos!)",
    F: "Fa-la-rá-lá",
    G: "Gó-ló-ri",
    H: "Hi-hi-hi-hi (4 batidas)",
    I: "I-bis (2 curtos)",
    J: "Ja-pa-nês-não",
    K: "Ká-te-ká (sanduíche)",
    L: "Li-mão-zi-nho",
    M: "Mãe-mãe (2 longos)",
    N: "Nã-o (longo + curto)",
    O: "Ó-ó-ó (3 longos)",
    P: "Pi-pó-có-pi",
    Q: "Quê-quê-ri-quê",
    R: "Ra-pá-ri (curto-longo-curto)",
    S: "Si-si-si (3 curtos)",
    T: "Tã (1 longo)",
    U: "U-ru-bú",
    V: "Vi-tó-ri-á (Sinfonia nº 5)",
    W: "Whis-ky-bom",
    X: "Xí-ca-ra-chá",
    Y: "Yó-yó-ló-gó",
    Z: "Zú-m-bi-do"
  };

  const HISTORY_TIMELINE = [
    {
      year: "1832–1837",
      title: "A Ideia no Navio e o Telégrafo",
      desc: "Ao voltar da Europa de navio, o pintor e inventor Samuel Morse ouviu sobre eletromagnetismo e imaginou enviar mensagens por fios usando pulsos elétricos.",
      sampleText: "OK",
      sampleLabel: "Pulso inicial: OK"
    },
    {
      year: "1844",
      title: "Primeira Mensagem Oficial",
      desc: "Em 24 de maio, Morse transmitiu 'WHAT HATH GOD WROUGHT' de Washington D.C. para Alfred Vail em Baltimore, a 64 km de distância.",
      sampleText: "WHAT HATH GOD WROUGHT",
      sampleLabel: "Mensagem de 1844"
    },
    {
      year: "1848–1865",
      title: "Nascimento do Morse Internacional",
      desc: "Friedrich Clemens Gerke reformulou o código na Alemanha removendo pausas internas ambíguas, criando a base do padrão global ITU.",
      sampleText: "ITU",
      sampleLabel: "Padrão ITU"
    },
    {
      year: "1906–1912",
      title: "O Rádio Marítimo e o SOS",
      desc: "Com Guglielmo Marconi levando o Morse ao rádio sem fio, o sinal SOS (... --- ...) foi adotado como chamada universal de socorro.",
      sampleText: "SOS",
      sampleLabel: "Sinal SOS"
    },
    {
      year: "Hoje",
      title: "Aviação, Radioamadorismo e Acessibilidade",
      desc: "Faróis de navegação aérea ainda transmitem identificadores em Morse, radioamadores cruzam continentes e pessoas com mobilidade reduzida usam Morse para digitar.",
      sampleText: "73",
      sampleLabel: "73 (Saudações)"
    }
  ];

  const STARTER_GROUPS = {
    et: ["E", "T", "I", "A", "N", "M"],
    koch: ["K", "M", "R", "S", "U", "A"],
    sos: ["S", "O", "C", "Q", "D"]
  };

  const DECODE_BANKS = {
    level1: [
      "E", "T", "I", "A", "N", "M",
      "EM", "TE", "NA", "AI", "EI", "NI", "MA", "ME", "TIA", "MAE", "ITEM", "MINA", "NETA", "TEMA"
    ],
    level2: [
      "OLA", "SOL", "MAR", "LUZ", "PAZ", "BEM", "RIO", "CEU", "VOZ", "SOM",
      "CAFE", "CASA", "VIDA", "AMOR", "AGUA", "FOGO", "REDE", "SINAL"
    ],
    level3: [
      "MORSE 1844", "RADIO 73", "CHAVE 10", "PONTO E TRACO", "SINAL LIVRE",
      "PORTO SEGURO", "CODIGO 24H", "FREQUENCIA 600", "BRASIL 2026"
    ],
    level4: [
      "SOS EM ALTO MAR",
      "CQ DE ESTACAO ALPHA",
      "MENSAGEM RECEBIDA QSL",
      "VELOCIDADE CONSTANTE",
      "APRENDER PELO RITMO"
    ]
  };

  const DICTATE_WORDS = [
    "E", "T", "A", "O", "SOL", "OLA", "PAZ", "MAR", "LUZ", "SOS", "MORSE", "RADIO", "SINAL"
  ];

  function normalizeChar(ch) {
    return ch
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase();
  }

  function normalizeTextForMorse(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase();
  }

  function hasAccentsOrUnsupported(rawText) {
    const raw = String(rawText || "");
    const normalized = normalizeTextForMorse(raw);
    const hasDiacritics = raw.toUpperCase() !== normalized;
    const unsupported = [];
    for (const ch of normalized) {
      if (ch !== " " && ch !== "\n" && !MORSE_DICT[ch]) {
        unsupported.push(ch);
      }
    }
    return { hasDiacritics, unsupported: [...new Set(unsupported)] };
  }

  function textToMorse(text) {
    const norm = normalizeTextForMorse(text).trim();
    if (!norm) return "";
    const words = norm.split(/\s+/);
    const encodedWords = words.map((word) => {
      const letters = [];
      for (const ch of word) {
        if (MORSE_DICT[ch]) {
          letters.push(MORSE_DICT[ch]);
        }
      }
      return letters.join(" ");
    });
    return encodedWords.filter(Boolean).join(" / ");
  }

  function morseToText(morse) {
    const clean = String(morse || "")
      .replace(/[·•]/g, ".")
      .replace(/[—–−]/g, "-")
      .trim();
    if (!clean) return "";

    // Words separated by '/' or 3+ spaces
    const words = clean.split(/\s*\/\s*|\s{3,}/);
    return words
      .map((word) => {
        const tokens = word.trim().split(/\s+/).filter(Boolean);
        return tokens
          .map((tok) => REVERSE_DICT[tok] || "?")
          .join("");
      })
      .join(" ");
  }

  function toPhonetic(code) {
    if (!code) return "";
    const parts = code.split("");
    return parts
      .map((sym, idx) => {
        if (sym === "-") return "dá";
        return idx === parts.length - 1 ? "dit" : "di";
      })
      .join("-");
  }

  function calculateUnits(text) {
    const norm = normalizeTextForMorse(text).trim();
    if (!norm) return { totalUnits: 0, dits: 0, dahs: 0, letters: 0, words: 0, timeline: [] };

    const words = norm.split(/\s+/);
    let totalUnits = 0;
    let dits = 0;
    let dahs = 0;
    let letters = 0;
    const timeline = [];

    words.forEach((word, wIdx) => {
      const validChars = [...word].filter((c) => MORSE_DICT[c]);
      validChars.forEach((ch, cIdx) => {
        letters++;
        const code = MORSE_DICT[ch];
        const symbols = code.split("");
        symbols.forEach((sym, sIdx) => {
          if (sym === ".") {
            dits++;
            totalUnits += 1;
            timeline.push({ type: "dit", label: "·", units: 1, char: ch });
          } else {
            dahs++;
            totalUnits += 3;
            timeline.push({ type: "dah", label: "—", units: 3, char: ch });
          }
          if (sIdx < symbols.length - 1) {
            totalUnits += 1;
            timeline.push({ type: "gap-intra", label: "1u", units: 1, char: ch });
          }
        });
        if (cIdx < validChars.length - 1) {
          totalUnits += 3;
          timeline.push({ type: "gap-letter", label: "3u", units: 3 });
        }
      });
      if (wIdx < words.length - 1 && validChars.length > 0) {
        totalUnits += 7;
        timeline.push({ type: "gap-word", label: "7u /", units: 7 });
      }
    });

    return {
      totalUnits,
      dits,
      dahs,
      letters,
      words: words.length,
      timeline
    };
  }

  function getCategory(char) {
    if (/^[A-Z]$/.test(char)) return "letters";
    if (/^[0-9]$/.test(char)) return "numbers";
    return "punctuation";
  }

  window.MorseData = {
    MORSE_DICT,
    REVERSE_DICT,
    MNEMONICS_PT,
    HISTORY_TIMELINE,
    STARTER_GROUPS,
    DECODE_BANKS,
    DICTATE_WORDS,
    normalizeChar,
    normalizeTextForMorse,
    hasAccentsOrUnsupported,
    textToMorse,
    morseToText,
    toPhonetic,
    calculateUnits,
    getCategory
  };
})();

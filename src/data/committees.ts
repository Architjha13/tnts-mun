/** Edition I archive. This list is independent of current-season registration choices. */
export const committees = [
  {
    index: "A♠",
    acronym: "UNGA / DISEC",
    name: "United Nations General Assembly, Disarmament and International Security Committee",
    brief: "Green energy transitions vs. indigenous resource rights.",
    agenda:
      "The Conflict Between Global Energy Transitions and the Violation of Indigenous Resource Sovereignty",
    context:
      "Batteries and power grids depend on minerals that are often found on Indigenous lands. Delegates considered who should decide whether mining goes ahead and how communities can protect their land and livelihoods.",
  },
  {
    index: "K♥",
    acronym: "UNCSW",
    name: "United Nations Commission on the Status of Women",
    brief: "Reproductive autonomy under state pro-natalist policies.",
    agenda:
      "Addressing the Regression of Reproductive Autonomy amidst State-Sponsored Pro-Natalist Economic Policies",
    context:
      "Some governments use financial incentives to encourage people to have more children. The commission examined where support for families can turn into pressure on personal reproductive choices.",
  },
  {
    index: "Q♦",
    acronym: "UNHRC",
    name: "United Nations Human Rights Council",
    brief: "Neuro-tech, predictive policing, and human rights.",
    agenda:
      "Examining Human Rights Violations in the Deployment of Neuro-Technology and Predictive Policing Algorithms",
    context:
      "A policing algorithm can direct scrutiny towards someone who has committed no offence. Delegates considered how to protect mental privacy and how people could challenge decisions made about them.",
  },
  {
    index: "J♣",
    acronym: "UNEP",
    name: "United Nations Environment Programme",
    brief: "Marine plastic pollution and single-use plastic policy.",
    agenda:
      "Strategies to Combat Marine Plastic Pollution and the Management of Single-Use Plastics",
    context:
      "A disposable wrapper can travel from a city drain to the open ocean. The debate covered limits on single-use products and who should pay for the waste they leave behind.",
  },
  {
    index: "10♠",
    acronym: "UN Women (UNW)",
    name: "United Nations Entity for Gender Equality and the Empowerment of Women",
    brief: "Women's digital safety, cyberstalking, and online harassment.",
    agenda:
      "Ensuring the Safety of Women in Digital Spaces: Combating Cyberstalking and Online Harassment",
    context:
      "Cyberstalking can follow a person across platforms and into everyday life. Delegates explored how reporting systems and law enforcement can protect women without forcing them out of public debate.",
  },
  {
    index: "9♥",
    acronym: "AIPPM",
    name: "All India Political Parties Meet",
    brief: "The 2026 Delimitation Commission and parliamentary power.",
    agenda:
      "Assessing the Constitutional Crisis arising from the 2026 Delimitation Commission and the Redistribution of Parliamentary Power",
    context:
      "Redrawing parliamentary constituencies can change how much influence each state has in national decisions. Party representatives weighed population-based representation against the balance of power between states.",
  },
  {
    index: "8♦",
    acronym: "JSP",
    name: "Joint Session of Parliament",
    brief: "The Uniform Civil Code (UCC) Bill, 2026 and gender justice.",
    agenda:
      "Deliberation on the Uniform Civil Code (UCC) Bill, 2026, with special emphasis on Gender Justice and Religious Personal Laws",
    context:
      "The proposed code raised questions about marriage, inheritance and divorce across religious communities. Members debated how a common civil framework could protect gender equality and freedom of religion.",
  },
  {
    index: "7♣",
    acronym: "International Press (IP)",
    name: "International Press",
    brief: "Reporting, editorial caricature, and photojournalism.",
    agenda: "Journalism, Caricature, Photography",
    context:
      "Reporters, caricaturists and photographers covered the same debates from different angles. Each had to decide which moments mattered and how to capture them accurately under deadline.",
  },
] as const;
export type CommitteeCard = (typeof committees)[number];

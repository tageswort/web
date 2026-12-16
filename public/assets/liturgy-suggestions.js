const reflectionPassages = {
  ADVENT: [
    ["Isaiah 40:3–5", "The image of preparing a road gives the parish a concrete way to reflect on making room for Christ."],
    ["Romans 15:4–6", "Paul connects the hope of Scripture with patience and unity in the community."],
  ],
  CHRISTMAS: [
    ["John 1:14", "The Word dwelling among us gives a starting point for reflecting on the Incarnation."],
    ["Galatians 4:4–7", "Paul connects Christ’s birth with our welcome into God’s family."],
  ],
  LENT: [
    ["Joel 2:12–13", "The invitation to return to God with the whole heart fits Lenten conversion."],
    ["Matthew 6:1–6, 16–18", "Jesus gives concrete examples of almsgiving, prayer, and fasting."],
  ],
  EASTER: [
    ["Romans 6:4", "Paul links the resurrection to walking in newness of life."],
    ["1 Peter 1:3–5", "Peter connects Christ’s resurrection to a living hope in difficult circumstances."],
  ],
  ORDINARY_TIME: [
    ["James 1:22–25", "James invites the community to put the Word it hears into practice."],
    ["Colossians 3:12–17", "Paul describes the everyday habits of a community shaped by Christ."],
  ],
};

const gospelPassages = [
  ["Luke 1:26-38", "Luke 1:38", "Mary’s response in the Annunciation opens a reflection on trust and saying yes to God."],
  ["Matthew 2:1-12", "Matthew 2:10–11", "The Magi’s joy and worship open a reflection on recognising Christ and offering what we have."],
  ["John 1:35-42", "1 Samuel 3:10", "Samuel’s readiness to listen echoes the first disciples’ response when Jesus calls them."],
  ["John 20:19-31", "John 20:26–29", "Jesus meets Thomas in his doubt and offers the gathered disciples peace."],
];

const seasonalMusic = {
  ADVENT: [
    ["O Come, O Come, Emmanuel", "The recurring appeal for Emmanuel fits Advent’s expectation of Christ’s coming."],
    ["Come, Thou Long-Expected Jesus", "Its prayer for Christ to come and free his people gives the gathering a shared Advent theme."],
    ["Creator of the Stars of Night", "The hymn’s invocation of Christ draws together Advent’s themes of light and expectation."],
  ],
  CHRISTMAS: [
    ["O Come, All Ye Faithful", "The invitation to adore Christ fits a Christmas-season gathering."],
    ["Of the Father’s Love Begotten", "The hymn connects the birth of Christ with the eternal Word."],
    ["Angels We Have Heard on High", "The angels’ praise gives the assembly a familiar Christmas-season song."],
  ],
  LENT: [
    ["Lord, Who Throughout These Forty Days", "Jesus’ time in the wilderness frames the assembly’s Lenten journey."],
    ["Forty Days and Forty Nights", "The hymn links fasting and prayer with following Christ through Lent."],
    ["Take Up Thy Cross", "Its call to discipleship suits a Lenten reflection on following Christ."],
  ],
  EASTER: [
    ["Christ the Lord Is Risen Today", "The refrain gives the gathered assembly a direct proclamation of the resurrection."],
    ["That Easter Day with Joy Was Bright", "Its account of the risen Christ meeting the disciples fits the Easter season."],
    ["The Strife Is O’er", "The hymn’s celebration of Christ’s victory fits the Easter season."],
  ],
  ORDINARY_TIME: [
    ["Praise to the Lord, the Almighty", "A hymn of praise gives the gathered parish a common voice at the start of Mass."],
    ["All Creatures of Our God and King", "Praise alongside all creation fits an entrance hymn of thanksgiving."],
    ["The Church’s One Foundation", "The hymn names the unity of the Church in Christ as the assembly gathers."],
  ],
};

const celebrationMusic = {
  Epiphany: ["As with Gladness Men of Old", "The hymn follows the Magi to Christ and turns their journey into a prayer for the assembly."],
  HolyFamily: ["Once in Royal David’s City", "The hymn recalls Jesus’ childhood and family life."],
  Advent4: ["The Angel Gabriel from Heaven Came", "Gabriel’s greeting to Mary fits the final Sunday of preparation for Christmas."],
};

export const musicLabels = {
  entrance: "Entrance hymn",
  gifts: "Music at the preparation of the gifts",
  communion: "Communion hymn",
  closing: "Closing hymn (optional)",
};

export const intentionLabels = {
  church: "For the Church",
  world: "For public leaders and the world",
  needs: "For people in need",
  community: "For the parish community",
};

const seasonalChurchPrayers = {
  ADVENT: "For the Church, that in this season of waiting we may make room for Christ through prayer and service.",
  CHRISTMAS: "For the Church, that the joy of Christ dwelling among us may renew our welcome for others.",
  LENT: "For the Church, that prayer, fasting and care for our neighbours may help us return to God with our whole hearts.",
  EASTER: "For the Church, that the hope of the risen Christ may give us courage to bring peace to others.",
  ORDINARY_TIME: "For the Church, that we may hear the Word with open hearts and put it into practice in our daily lives.",
};

export function liturgySuggestions(season, event) {
  const gospel = gospelPassages.find(([citation]) => event.readings.gospel.includes(citation));
  const celebrationHymn = celebrationMusic[event.key];
  const seasonHymns = celebrationHymn ? [celebrationHymn, ...seasonalMusic[season]] : seasonalMusic[season];
  const gifts = [
    ["Where Charity and Love Prevail", "The theme of love and unity fits the presentation of the community’s gifts."],
    ["Take My Life and Let It Be", "The text makes the offering of our own lives a concrete response to the preparation of the gifts."],
  ];
  const communion = [
    ["One Bread, One Body", "The hymn connects sharing one bread with the unity of those receiving Communion."],
    ["Gift of Finest Wheat", "Its Eucharistic theme fits the Communion procession."],
  ];
  if (season === "EASTER") {
    communion.unshift(["At the Lamb’s High Feast We Sing", "The image of the Paschal Lamb connects Communion with the Easter season."]);
  }
  const closing = [
    ["Now Thank We All Our God", "A song of thanksgiving gives the assembly a way to carry the celebration into the week."],
    ["Go to the World!", "Its language of mission echoes the sending of the assembly after Mass."],
  ];
  return {
    reflection: [...(gospel ? [gospel.slice(1)] : []), ...reflectionPassages[season]],
    music: { entrance: seasonHymns, gifts, communion, closing },
    intentions: {
      church: [
        [seasonalChurchPrayers[season], "Links the Church’s intention with the season of this Sunday’s celebration."],
        ["For the Church and its ministers, that they may proclaim the Gospel with patience and listen with care.", "Focuses on the Church’s ministry of sharing and listening to the Word."],
      ],
      world: [
        ["For all who serve in public office, that they may protect the vulnerable and work for a just peace.", "Prays for public leaders and those affected by their decisions."],
        ["For communities divided by violence, that those working for reconciliation may find courage and support.", "Gives the whole assembly a concrete intention for peace."],
      ],
      needs: [
        ["For people who are sick, grieving or alone, that they may receive practical help and companionship.", "Names people in need and the care the community can offer."],
        ["For people without secure food or housing, that their immediate needs may be met and their dignity respected.", "Makes room for a particular need and the people who respond to it."],
      ],
      community: [
        ["For our parish, that newcomers may find a welcome and that we may notice and serve our neighbours.", "Brings the prayer close to the parish’s own life and responsibilities."],
        ["For those in our parish who care for others, that they may have the support and rest they need.", "Recognises the work of carers and a need the parish can respond to."],
      ],
    },
  };
}

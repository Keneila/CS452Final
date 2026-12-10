/* Seed content for the Library, topic pages and per-phase tips.
   This is the single source of truth for content:
   - In the browser, InMemoryContentDAO serves it directly.
   - tools/generate-content-seed.mjs turns it into db/postgres/seed-content.sql.
   Edit the text here, then re-run the generator to update the SQL seed. */

// Short articles opened from "See more" buttons on the Calendar.
export const TOPICS = {
  "phase": {
    "title": "Your cycle phases",
    "intro": "A cycle has four phases: your period, the follicular phase (estrogen rises), ovulation (an egg is released about 14 days before your next period), and the luteal phase (progesterone rises, then both hormones fall if there is no pregnancy).",
    "points": [
      "Most adult cycles last 21 to 35 days.",
      "The luteal phase is usually the steadiest part, about 12 to 14 days.",
      "Your predictions use your own logged cycles and sign-up answers."
    ],
    "doctor": "Cycles shorter than 21 or longer than 35 days, or cycles that change a lot from month to month, are worth checking with a doctor.",
    "src": {
      "name": "MedlinePlus: Menstruation",
      "url": "https://medlineplus.gov/menstruation.html",
      "domain": "medlineplus.gov"
    }
  },
  "cramps": {
    "title": "Cramps",
    "intro": "Cramps come from prostaglandins, chemicals that make the uterus contract to shed its lining. They usually start just before or as your period begins and ease within 2 to 3 days.",
    "points": [
      "Heat on your lower belly or back can help.",
      "Pain relievers like ibuprofen tend to work best when taken early. Follow the label.",
      "Regular exercise may reduce cramps over time."
    ],
    "doctor": "Pain that keeps you from school or work, gets worse over time, or does not improve with pain relievers can be a sign of a condition like endometriosis or adenomyosis.",
    "src": {
      "name": "MedlinePlus: Period Pain",
      "url": "https://medlineplus.gov/periodpain.html",
      "domain": "medlineplus.gov"
    }
  },
  "cravings": {
    "title": "Cravings",
    "intro": "Many people crave sweet, salty or carb-heavy foods in the days before their period. Hormone shifts that affect appetite and mood are a likely reason.",
    "points": [
      "Regular meals with complex carbs like oats, whole grains and beans can keep energy steadier.",
      "Pair a treat with protein or fiber instead of skipping it.",
      "Less salt may help with bloating."
    ],
    "doctor": "Big appetite changes, or eating that feels out of control, are worth bringing up with a doctor.",
    "src": {
      "name": "MedlinePlus: Premenstrual Syndrome",
      "url": "https://medlineplus.gov/premenstrualsyndrome.html",
      "domain": "medlineplus.gov"
    }
  },
  "energy": {
    "title": "Energy levels",
    "intro": "Energy often rises in the follicular phase, peaks around ovulation, and dips before and during your period.",
    "points": [
      "Plan demanding tasks for higher-energy days when you can.",
      "Light movement like a walk can lift energy on low days.",
      "Iron-rich foods help replace iron lost during your period."
    ],
    "doctor": "Constant exhaustion, especially with heavy periods, can be a sign of anemia. A doctor can check with a simple blood test.",
    "src": {
      "name": "MedlinePlus: Menstruation",
      "url": "https://medlineplus.gov/menstruation.html",
      "domain": "medlineplus.gov"
    }
  },
  "sleep": {
    "title": "Sleep",
    "intro": "Adults need about 7 to 9 hours of sleep. Many people sleep more lightly in the days before their period, when body temperature runs slightly higher.",
    "points": [
      "Keep a steady bedtime, especially before early mornings.",
      "A cool, dark room helps when your body runs warm.",
      "Limit caffeine after midday."
    ],
    "doctor": "Ongoing trouble sleeping, or sleep problems that come with severe mood changes before your period, are worth discussing with a doctor.",
    "src": {
      "name": "MedlinePlus: Healthy Sleep",
      "url": "https://medlineplus.gov/healthysleep.html",
      "domain": "medlineplus.gov"
    }
  },
  "mood": {
    "title": "Mood and feelings",
    "intro": "Hormone changes can affect mood, especially in the week or two before your period. Feeling more sensitive, irritable or anxious then is common.",
    "points": [
      "Tracking moods helps you spot your pattern.",
      "Exercise, sleep and time outdoors can help.",
      "Let people close to you know what tends to help."
    ],
    "doctor": "If mood changes are severe or disrupt your life, talk to a doctor. Severe premenstrual mood symptoms can be PMDD, which is treatable. If you ever have thoughts of harming yourself, get help right away.",
    "src": {
      "name": "MedlinePlus: Premenstrual Syndrome",
      "url": "https://medlineplus.gov/premenstrualsyndrome.html",
      "domain": "medlineplus.gov"
    }
  },
  "flow": {
    "title": "Period flow",
    "intro": "A typical period lasts 2 to 7 days. Flow is usually heaviest in the first day or two.",
    "points": [
      "Spotting is a few drops. Heavy flow means changing products every couple of hours.",
      "Small clots can be normal on heavy days.",
      "Logging flow helps you notice changes over time."
    ],
    "doctor": "Soaking through a pad or tampon every hour for several hours, passing clots larger than a quarter, or bleeding longer than 7 days should be checked by a doctor.",
    "src": {
      "name": "ACOG: Heavy Menstrual Bleeding",
      "url": "https://www.acog.org/womens-health/faqs/heavy-menstrual-bleeding",
      "domain": "acog.org"
    }
  },
  "symptoms": {
    "title": "Cycle symptoms",
    "intro": "Many symptoms follow a pattern across your cycle. The more days you log, the better the app can spot yours.",
    "points": [
      "Common ones include cramps, bloating, headaches, acne and breast tenderness.",
      "Symptoms often cluster just before and during your period.",
      "Missing a day is fine. Predictions just get less certain."
    ],
    "doctor": "New, severe or unusual symptoms should be checked by a doctor.",
    "src": {
      "name": "MedlinePlus: Menstruation",
      "url": "https://medlineplus.gov/menstruation.html",
      "domain": "medlineplus.gov"
    }
  },
  "pms": {
    "title": "PMS",
    "intro": "Premenstrual syndrome is a mix of physical and emotional symptoms in the 1 to 2 weeks before a period. They usually ease within a few days after it starts.",
    "points": [
      "Exercise, regular sleep, and less salt, caffeine and alcohol may help.",
      "Some research supports calcium for easing PMS symptoms.",
      "Tracking helps you and your doctor see the pattern."
    ],
    "doctor": "If symptoms disrupt your daily life, a doctor can help and can check for PMDD.",
    "src": {
      "name": "MedlinePlus: Premenstrual Syndrome",
      "url": "https://medlineplus.gov/premenstrualsyndrome.html",
      "domain": "medlineplus.gov"
    }
  },
  "stress": {
    "title": "Stress",
    "intro": "Stress can make cycle symptoms feel worse, and high stress can even delay a period.",
    "points": [
      "Short breaks, movement and sleep all help.",
      "Check whether stress lines up with symptom flares in your history.",
      "Plan ahead for busy weeks that land on low-energy days."
    ],
    "doctor": "If stress feels unmanageable, or your periods stop, talk to a doctor.",
    "src": {
      "name": "MedlinePlus: Stress",
      "url": "https://medlineplus.gov/stress.html",
      "domain": "medlineplus.gov"
    }
  },
  "headache": {
    "title": "Headaches",
    "intro": "Some people get headaches just before or during their period, likely linked to the drop in estrogen.",
    "points": [
      "Stay hydrated and keep regular meals and sleep.",
      "Pain relievers can help when taken early. Follow the label.",
      "Logging headaches helps the app predict them."
    ],
    "doctor": "Severe headaches, migraines with vision changes, or a sudden worst-ever headache need medical care right away.",
    "src": {
      "name": "MedlinePlus: Headache",
      "url": "https://medlineplus.gov/headache.html",
      "domain": "medlineplus.gov"
    }
  },
  "meds": {
    "title": "Medications and your cycle",
    "intro": "Some medicines can change your cycle or symptoms. Hormonal birth control changes bleeding patterns, blood thinners can make periods heavier, and pain relievers like ibuprofen can ease cramps.",
    "points": [
      "Take medicines as prescribed or as the label directs.",
      "Logging when you take them helps you and your doctor see what is working.",
      "A pharmacist can check for interactions between your medicines."
    ],
    "doctor": "Talk to your doctor before starting or stopping a medicine, or if your periods change after starting a new one.",
    "src": {
      "name": "MedlinePlus: Drugs, Herbs and Supplements",
      "url": "https://medlineplus.gov/druginformation.html",
      "domain": "medlineplus.gov"
    }
  }
};

// Library categories, each with its articles.
export const LIBRARY = [
  {
    "id": "phases",
    "name": "Cycle phases & hormones",
    "desc": "How your cycle works",
    "subs": [
      {
        "id": "menstrual",
        "title": "Menstrual phase (your period)",
        "summary": "Day 1 to about day 5",
        "overview": "Your cycle starts on the first day of bleeding. Estrogen and progesterone are at their lowest, so the lining of the uterus sheds. A period usually lasts 2 to 7 days.",
        "points": [
          "Cramps come from prostaglandins, which make the uterus contract.",
          "Energy often dips, especially on the heaviest days.",
          "Rest, heat, gentle movement and iron-rich foods can help."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "MedlinePlus: Period Pain",
            "url": "https://medlineplus.gov/periodpain.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "follicular",
        "title": "Follicular phase",
        "summary": "From day 1 until ovulation",
        "overview": "The follicular phase starts on day 1 and overlaps with your period. Follicle-stimulating hormone (FSH) helps follicles in the ovaries grow, and rising estrogen rebuilds the lining of the uterus.",
        "points": [
          "This phase varies the most in length, which is why cycle lengths differ.",
          "Rising estrogen is often linked with more energy and a better mood.",
          "Some people notice clearer skin."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "ovulation",
        "title": "Ovulation",
        "summary": "When an egg is released",
        "overview": "A surge of luteinizing hormone (LH) causes a mature egg to be released. This usually happens about 14 days before the next period, not on day 14 for everyone. The egg lives about 12 to 24 hours.",
        "points": [
          "Signs can include clear, stretchy discharge and mild pain on one side.",
          "Pregnancy is possible on about 6 days around ovulation.",
          "Fertile days in this app are estimates and are not birth control."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "luteal",
        "title": "Luteal phase",
        "summary": "After ovulation until your period",
        "overview": "After ovulation, the empty follicle (called the corpus luteum) makes progesterone, which thickens the lining of the uterus. This phase usually lasts 12 to 14 days. If there is no pregnancy, progesterone and estrogen fall and your period starts.",
        "points": [
          "In the last week, many people notice PMS: bloating, breast tenderness, cravings or mood changes.",
          "Body temperature runs slightly higher, and sleep can be lighter.",
          "Exercise, steady sleep and calcium-rich foods may ease PMS. Severe mood changes are worth a doctor visit."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Premenstrual Syndrome",
            "url": "https://medlineplus.gov/premenstrualsyndrome.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "hormones",
        "title": "Estrogen & progesterone",
        "summary": "The hormones behind the changes",
        "overview": "Estrogen rises during the follicular phase and peaks before ovulation, when a surge of luteinizing hormone (LH) releases the egg. Progesterone rises after ovulation to prepare the uterine lining. If there is no pregnancy, both fall and the lining sheds as your period.",
        "points": [
          "Rising estrogen is often linked with higher energy.",
          "The drop in both hormones before a period is linked to PMS.",
          "Hormonal birth control changes this pattern."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "length",
        "title": "Cycle length & tracking",
        "summary": "What is normal and why it varies",
        "overview": "It is normal for cycle length to vary a little. Stress, illness, travel, big changes in exercise or weight, and some medicines can shift it. Cycles are often irregular for the first few years after periods start and again closer to menopause.",
        "points": [
          "Track the first day of each period to find your average.",
          "A change of a few days is common.",
          "Several months of irregular cycles is worth discussing with a doctor."
        ],
        "sources": [
          {
            "name": "ACOG: Abnormal Uterine Bleeding",
            "url": "https://www.acog.org/womens-health/faqs/abnormal-uterine-bleeding",
            "domain": "acog.org"
          },
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      }
    ]
  },
  {
    "id": "symptoms",
    "name": "Common symptoms",
    "desc": "Cramps, cravings, mood and more",
    "subs": [
      {
        "id": "cramps",
        "title": "Cramps",
        "summary": "Why they happen and what helps",
        "overview": "Cramps come from prostaglandins, chemicals that make the uterus contract to shed its lining. They usually start just before or as your period begins and ease within 2 to 3 days.",
        "points": [
          "Heat, gentle movement and pain relievers like ibuprofen can help.",
          "Pain relievers tend to work best when taken early. Follow the label.",
          "Pain that disrupts school or work is worth a doctor visit."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Period Pain",
            "url": "https://medlineplus.gov/periodpain.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: Dysmenorrhea: Painful Periods",
            "url": "https://www.acog.org/womens-health/faqs/dysmenorrhea-painful-periods",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "pms",
        "title": "PMS & mood",
        "summary": "Changes in the week or two before a period",
        "overview": "Premenstrual syndrome is a mix of physical and emotional symptoms in the 1 to 2 weeks before a period, like bloating, breast tenderness, irritability or sadness. Symptoms usually ease within a few days after the period starts.",
        "points": [
          "PMS is very common, and severity varies a lot between people.",
          "Exercise, regular sleep, and less salt, caffeine and alcohol may help.",
          "Some research supports calcium for easing PMS symptoms."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Premenstrual Syndrome",
            "url": "https://medlineplus.gov/premenstrualsyndrome.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: Premenstrual Syndrome (PMS)",
            "url": "https://www.acog.org/womens-health/faqs/premenstrual-syndrome",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "cravings",
        "title": "Cravings & bloating",
        "summary": "Appetite changes before your period",
        "overview": "Many people crave sweet, salty or carb-heavy foods before their period and feel bloated. Hormone shifts that affect appetite, mood and water balance are likely reasons.",
        "points": [
          "Regular meals with complex carbs can keep energy steadier.",
          "Less salt may reduce bloating.",
          "Pair a treat with protein or fiber rather than skipping it."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Premenstrual Syndrome",
            "url": "https://medlineplus.gov/premenstrualsyndrome.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "energysleep",
        "title": "Energy & sleep",
        "summary": "Why tiredness comes and goes",
        "overview": "Energy often rises in the follicular phase and dips before and during your period. Many people also sleep more lightly before their period. Adults generally need 7 to 9 hours of sleep.",
        "points": [
          "Keep a steady bedtime, especially on low-energy days.",
          "Iron-rich foods help replace what is lost during your period.",
          "Constant exhaustion with heavy periods can be a sign of anemia."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Healthy Sleep",
            "url": "https://medlineplus.gov/healthysleep.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "headaches",
        "title": "Headaches",
        "summary": "Period-related headaches and migraines",
        "overview": "Some people get headaches or migraines just before or during their period, likely linked to the drop in estrogen.",
        "points": [
          "Hydration, regular meals and sleep can help prevent them.",
          "Logging headaches helps you and the app spot the pattern.",
          "A sudden, severe headache needs medical care right away."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Headache",
            "url": "https://medlineplus.gov/headache.html",
            "domain": "medlineplus.gov"
          }
        ]
      }
    ]
  },
  {
    "id": "conditions",
    "name": "Conditions",
    "desc": "When symptoms may point to something more",
    "subs": [
      {
        "id": "endo",
        "title": "Endometriosis",
        "summary": "Painful periods and pelvic pain",
        "overview": "Endometriosis is when tissue similar to the lining of the uterus grows outside the uterus. It can cause painful periods, pelvic pain, pain during sex, heavy bleeding and trouble getting pregnant. It affects roughly 1 in 10 women of reproductive age, and diagnosis often takes years.",
        "points": [
          "Period pain that disrupts daily life is not something you just have to live with.",
          "Diagnosis may involve an exam, imaging, or a minor surgery called laparoscopy.",
          "Treatments include pain relief, hormonal medicines and surgery."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Endometriosis",
            "url": "https://medlineplus.gov/endometriosis.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: Endometriosis",
            "url": "https://www.acog.org/womens-health/faqs/endometriosis",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "adeno",
        "title": "Adenomyosis",
        "summary": "Heavy, painful periods from the uterine wall",
        "overview": "Adenomyosis is when tissue like the lining of the uterus grows into the muscle wall of the uterus. It can cause heavy or long periods, severe cramps, pelvic pain and an enlarged, tender uterus. It is often found in people in their 30s and 40s, and it can happen alongside endometriosis.",
        "points": [
          "It is usually diagnosed with an ultrasound or MRI.",
          "Treatments include pain relief, hormonal medicines such as a hormonal IUD, and surgery in some cases.",
          "Heavy bleeding from adenomyosis can lead to anemia, so tell your doctor if you feel very tired."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Adenomyosis",
            "url": "https://medlineplus.gov/ency/article/001513.htm",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "pcos",
        "title": "PCOS",
        "summary": "Polycystic ovary syndrome",
        "overview": "PCOS is a common hormone condition. It can cause irregular or missed periods, acne, extra facial or body hair, and small fluid-filled sacs on the ovaries.",
        "points": [
          "It is one of the most common causes of irregular periods.",
          "It is linked with insulin resistance, so doctors may check blood sugar.",
          "Treatment depends on symptoms and goals."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Polycystic Ovary Syndrome",
            "url": "https://medlineplus.gov/polycysticovarysyndrome.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: Polycystic Ovary Syndrome (PCOS)",
            "url": "https://www.acog.org/womens-health/faqs/polycystic-ovary-syndrome-pcos",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "pmdd",
        "title": "PMDD",
        "summary": "A severe form of PMS",
        "overview": "Premenstrual dysphoric disorder causes intense mood symptoms like depression, anxiety or irritability in the week or two before a period, strong enough to disrupt work, school or relationships.",
        "points": [
          "Symptoms ease within a few days after the period starts.",
          "Tracking symptoms over at least two cycles helps with diagnosis.",
          "Treatments include certain antidepressants, birth control and therapy."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Premenstrual Syndrome",
            "url": "https://medlineplus.gov/premenstrualsyndrome.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: Premenstrual Syndrome (PMS)",
            "url": "https://www.acog.org/womens-health/faqs/premenstrual-syndrome",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "fibroids",
        "title": "Uterine fibroids",
        "summary": "Noncancerous growths in the uterus",
        "overview": "Fibroids are noncancerous growths in the uterus. Many cause no symptoms, but some cause heavy or long periods, pelvic pressure, or needing to pee often.",
        "points": [
          "They are very common, especially with age.",
          "An ultrasound can usually find them.",
          "Treatment ranges from monitoring to medicine or procedures."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Uterine Fibroids",
            "url": "https://medlineplus.gov/uterinefibroids.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "irregular",
        "title": "Irregular or missed periods",
        "summary": "When your cycle is unpredictable",
        "overview": "Periods less than 21 or more than 35 days apart, cycles that vary a lot, or periods that stop for 3 months or more can have many causes, including pregnancy, stress, thyroid problems, PCOS and some medicines.",
        "points": [
          "Take a pregnancy test if a period is late and pregnancy is possible.",
          "Your calendar history can help a doctor find the cause.",
          "Most causes are treatable."
        ],
        "sources": [
          {
            "name": "ACOG: Abnormal Uterine Bleeding",
            "url": "https://www.acog.org/womens-health/faqs/abnormal-uterine-bleeding",
            "domain": "acog.org"
          }
        ]
      }
    ]
  },
  {
    "id": "bc",
    "name": "Birth control & meds",
    "desc": "How they affect your cycle and this app",
    "subs": [
      {
        "id": "hormonal",
        "title": "Hormonal birth control",
        "summary": "Pill, patch, ring, shot and implant",
        "overview": "Hormonal methods prevent pregnancy, and many of them stop ovulation. That means the bleeding during the placebo week of the pill is a withdrawal bleed, not a true period.",
        "points": [
          "Periods often become lighter or less painful, and some people stop bleeding.",
          "Spotting is common in the first few months.",
          "Predictions in this app become estimates of bleeding days, not ovulation."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Birth Control",
            "url": "https://medlineplus.gov/birthcontrol.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "iud",
        "title": "IUDs",
        "summary": "Hormonal vs. copper",
        "overview": "Hormonal IUDs often make periods lighter, and some people stop having them. Copper IUDs have no hormones, so ovulation continues, but periods may be heavier or crampier, especially at first.",
        "points": [
          "Tell the app which type you have in your Profile.",
          "Irregular bleeding is common in the first months.",
          "Severe pain or fever after insertion needs a doctor."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Birth Control",
            "url": "https://medlineplus.gov/birthcontrol.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "pain",
        "title": "Pain relievers",
        "summary": "Using NSAIDs safely for cramps",
        "overview": "NSAIDs like ibuprofen and naproxen lower prostaglandins, the chemicals behind cramps. They tend to work best when started early in your period.",
        "points": [
          "Always follow the label dose.",
          "Ask a doctor or pharmacist first if you have stomach, kidney or bleeding problems.",
          "Heat and gentle movement can help too."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Pain Relievers",
            "url": "https://medlineplus.gov/painrelievers.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "notbc",
        "title": "Cycle tracking is not birth control",
        "summary": "Why fertile-day estimates are not protection",
        "overview": "Fertile days in this app are estimates. An app alone is not a reliable way to prevent pregnancy. Fertility awareness methods need training and daily body signs like temperature and discharge.",
        "points": [
          "Use a proven method if you want to avoid pregnancy.",
          "A doctor can help you choose one that fits you.",
          "Emergency contraception is available if a method fails."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Birth Control",
            "url": "https://medlineplus.gov/birthcontrol.html",
            "domain": "medlineplus.gov"
          }
        ]
      }
    ]
  },
  {
    "id": "basics",
    "name": "Period basics & products",
    "desc": "What is normal and what to use",
    "subs": [
      {
        "id": "normal",
        "title": "What is a normal period?",
        "summary": "Length, flow and timing",
        "overview": "A typical period lasts 2 to 7 days and comes every 21 to 35 days in adults. Flow is usually heaviest in the first day or two, and small clots can be normal on heavy days.",
        "points": [
          "Every body is a little different.",
          "Changes from your usual pattern are worth noting.",
          "Your calendar shows your own normal over time."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "products",
        "title": "Pads, tampons, cups & more",
        "summary": "Choosing what works for you",
        "overview": "Options include pads, tampons, menstrual cups and discs, and period underwear. The best choice is whatever is comfortable and fits your life.",
        "points": [
          "Change tampons every 4 to 8 hours and use the lowest absorbency you need.",
          "Clean cups and discs as the package directs.",
          "Toxic shock syndrome is rare but serious. Get care right away for sudden fever, rash or vomiting with a tampon or cup in."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "heavy",
        "title": "Heavy bleeding",
        "summary": "When flow is more than normal",
        "overview": "Heavy menstrual bleeding is common and treatable. Signs include soaking through a pad or tampon every hour for several hours, needing to double up on products, or passing clots larger than a quarter.",
        "points": [
          "Heavy periods can lead to anemia and tiredness.",
          "Causes include fibroids, adenomyosis, hormone changes and bleeding disorders.",
          "A doctor can help find the cause and treatment."
        ],
        "sources": [
          {
            "name": "ACOG: Heavy Menstrual Bleeding",
            "url": "https://www.acog.org/womens-health/faqs/heavy-menstrual-bleeding",
            "domain": "acog.org"
          }
        ]
      }
    ]
  },
  {
    "id": "fertility",
    "name": "Fertility & ovulation",
    "desc": "Your fertile window, explained",
    "subs": [
      {
        "id": "window",
        "title": "The fertile window",
        "summary": "When pregnancy is possible",
        "overview": "Pregnancy is possible on about six days each cycle: the five days before ovulation and the day of ovulation, because sperm can live in the body for up to five days.",
        "points": [
          "Ovulation timing shifts from cycle to cycle.",
          "The fertile days in this app are estimates.",
          "They should not be used as birth control on their own."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "signs",
        "title": "Signs of ovulation",
        "summary": "What your body may tell you",
        "overview": "Some people notice clear, stretchy discharge, mild pain on one side of the pelvis, or a small rise in basal body temperature after ovulation.",
        "points": [
          "Not everyone notices signs.",
          "Ovulation tests detect the LH surge in urine.",
          "Logging signs can make estimates more personal."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      }
    ]
  },
  {
    "id": "stages",
    "name": "Life stages",
    "desc": "First periods to menopause",
    "subs": [
      {
        "id": "first",
        "title": "First periods",
        "summary": "What to expect early on",
        "overview": "Periods usually start between ages 10 and 15. Cycles are often irregular for the first couple of years while the body settles into a pattern.",
        "points": [
          "Early cycles can vary a lot in length.",
          "Severe pain or very heavy bleeding is still worth a doctor visit.",
          "No period by age 15 is worth checking."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "postpartum",
        "title": "After pregnancy",
        "summary": "When periods come back",
        "overview": "Periods can return within weeks after giving birth if you are not breastfeeding, and later if you are. Ovulation can happen before the first period returns.",
        "points": [
          "Early cycles after birth may be irregular.",
          "Pregnancy is possible before your period returns.",
          "Very heavy bleeding after birth needs medical care."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      },
      {
        "id": "peri",
        "title": "Perimenopause & menopause",
        "summary": "The transition years",
        "overview": "Perimenopause is the transition before menopause, often starting in your 40s, with irregular periods, hot flashes and sleep changes. Menopause is 12 months in a row without a period, at an average age of about 51 in the US.",
        "points": [
          "Cycle predictions get less certain during this time.",
          "Bleeding after menopause should always be checked.",
          "Many treatments can ease symptoms."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menopause",
            "url": "https://medlineplus.gov/menopause.html",
            "domain": "medlineplus.gov"
          },
          {
            "name": "ACOG: The Menopause Years",
            "url": "https://www.acog.org/womens-health/faqs/the-menopause-years",
            "domain": "acog.org"
          }
        ]
      }
    ]
  },
  {
    "id": "doctor",
    "name": "When to see a doctor",
    "desc": "Signs worth getting checked",
    "subs": [
      {
        "id": "redflags",
        "title": "Signs to get checked",
        "summary": "Symptoms you should not ignore",
        "overview": "See a doctor for pain that disrupts daily life, soaking through a pad or tampon every hour for several hours, bleeding between periods or after sex, periods that stop for 3 months or more, or cycles shorter than 21 or longer than 35 days.",
        "points": [
          "Sudden high fever, rash or dizziness while using a tampon is an emergency.",
          "Severe mood changes before periods are treatable.",
          "Trust yourself. If something feels wrong, get it checked."
        ],
        "sources": [
          {
            "name": "ACOG: Abnormal Uterine Bleeding",
            "url": "https://www.acog.org/womens-health/faqs/abnormal-uterine-bleeding",
            "domain": "acog.org"
          },
          {
            "name": "ACOG: Heavy Menstrual Bleeding",
            "url": "https://www.acog.org/womens-health/faqs/heavy-menstrual-bleeding",
            "domain": "acog.org"
          }
        ]
      },
      {
        "id": "prepare",
        "title": "Preparing for an appointment",
        "summary": "What to bring and ask",
        "overview": "Doctors often ask when your last few periods started, how long they lasted, how heavy they were, what symptoms you had, and what medicines you take. Your calendar history in this app can help you answer.",
        "points": [
          "Write down your questions ahead of time.",
          "Note how symptoms affect school, work or sleep.",
          "Bring a list of medicines and birth control."
        ],
        "sources": [
          {
            "name": "MedlinePlus: Menstruation",
            "url": "https://medlineplus.gov/menstruation.html",
            "domain": "medlineplus.gov"
          }
        ]
      }
    ]
  }
];

// Tips for each cycle stage (p1 = period days 1-2, p2 = rest of period, fol = follicular,
// ov = ovulation window, early = early luteal, late = last week before a period).
//   energy:           1 (very low) to 5 (high)
//   why:              one-line reason shown in the Forecast
//   feelTopic:        topic id opened from "You might feel"
//   summary:          the short tip shown in each row
//   explainSelf:      the longer "Why" text for the person tracking
//   explainSupporter: the longer "Why" text for a close relationship (falls back to explainSelf)
export const STAGES = {
  "p1": {
    "energy": 1,
    "why": "Prostaglandins cause cramps early in a period, and blood loss can lower energy.",
    "feelTopic": "cramps",
    "summary": {
      "feel": "Cramps, lower energy, back ache",
      "eat": "Iron-rich foods like beans, spinach or lean meat, with vitamin C",
      "move": "Rest or a gentle walk; heat can ease cramps",
      "sleep": "8 or more hours",
      "help": "Offer a heating pad or warm drink, and take a chore off their plate",
      "snack": "Warm tea, dark chocolate, water",
      "together": "A cozy night in",
      "supplies": "Period products, pain relief and a heating pad",
      "checkin": "Ask how they are feeling and if they need anything",
      "plans": "Energy is often low. Keep plans flexible and low-key"
    },
    "explainSelf": {
      "feel": "Prostaglandins make the uterus contract to shed its lining. That causes cramps, which can spread to the lower back, and blood loss plus poor sleep can leave you tired.",
      "eat": "You lose iron with each period. Pairing iron foods with vitamin C (citrus, peppers, tomatoes) helps your body absorb it, and water can ease bloating.",
      "move": "Gentle movement increases blood flow and eases cramps for some people, but resting is fine too. Heat on your belly or back relaxes the muscles.",
      "sleep": "Pain and low hormone levels can make sleep lighter. A heating pad and a cool, dark room can help you settle.",
      "help": "Small, practical help (a chore, a warm drink, a heating pad) often means more than advice. Ask what they need.",
      "snack": "Warm drinks can be soothing, and iron-rich snacks help replace what is lost. Dark chocolate is a favorite for many.",
      "together": "Low-effort plans like a movie or takeout let them rest without missing out."
    },
    "explainSupporter": {
      "feel": "Chemicals called prostaglandins make the uterus contract to shed its lining. That causes cramps, which can spread to the lower back, and blood loss plus poor sleep can leave them tired.",
      "supplies": "Having pads or tampons, pain relief and a heating pad on hand means they don't have to go looking when they feel worst.",
      "checkin": "A short, low-pressure check-in shows you care without making them explain how they feel.",
      "plans": "The first days of a period are often the hardest. Being flexible if they cancel or want a quiet night helps a lot."
    }
  },
  "p2": {
    "energy": 2,
    "why": "Cramps usually ease after the first 2 to 3 days as prostaglandin levels fall.",
    "feelTopic": "flow",
    "summary": {
      "feel": "Cramps easing, energy slowly coming back",
      "eat": "Iron-rich foods and plenty of water",
      "move": "Walking or gentle yoga",
      "sleep": "7 to 9 hours",
      "help": "Keep plans low-key and flexible",
      "snack": "Fruit, nuts, water",
      "together": "A short walk",
      "supplies": "Period products for a few more days",
      "checkin": "A quick message to see how they are doing",
      "plans": "Energy is coming back. Light plans work well"
    },
    "explainSelf": {
      "feel": "Prostaglandin levels drop after the first couple of days, so cramps usually fade, and estrogen starts rising again.",
      "eat": "Keep replacing iron while you are still bleeding, and drink water to make up for fluid loss.",
      "move": "As energy returns, walking or yoga is an easy way to ease back into exercise.",
      "sleep": "Most adults need 7 to 9 hours. A steady bedtime helps your energy recover.",
      "help": "Energy is coming back, but they may still be tired. Keeping plans flexible helps.",
      "snack": "Water and iron-rich foods help them recover.",
      "together": "A short walk or a relaxed outing can feel good as cramps ease."
    },
    "explainSupporter": {
      "feel": "Prostaglandin levels drop after the first couple of days, so cramps usually fade and energy starts to return.",
      "supplies": "Bleeding usually lasts 2 to 7 days, so they may still need products for a few more days.",
      "checkin": "They may be feeling better but still a little tired.",
      "plans": "As cramps ease, short outings usually feel fine again."
    }
  },
  "fol": {
    "energy": 4,
    "why": "Rising estrogen in the follicular phase is often linked with more energy and a better mood.",
    "feelTopic": "energy",
    "summary": {
      "feel": "Energy and mood often rising",
      "eat": "Balanced meals with protein and whole grains",
      "move": "A good time for harder workouts",
      "sleep": "7 to 9 hours",
      "help": "A great time for plans and activities together",
      "snack": "Whatever they love",
      "together": "Try something new or active",
      "supplies": "Nothing special needed right now",
      "checkin": "A good time for a longer catch-up",
      "plans": "Energy is often good. A great time to make plans"
    },
    "explainSelf": {
      "feel": "Estrogen rises as an egg matures. Many people notice more energy, a brighter mood and clearer skin.",
      "eat": "Protein and whole grains give steady fuel for the extra activity this phase often brings.",
      "move": "Many people feel stronger and recover faster now, so it can be a good time for harder workouts or trying something new.",
      "sleep": "7 to 9 hours helps you make the most of the higher-energy days.",
      "help": "Many people feel energetic and social now, so it is a good time to make plans together.",
      "snack": "No special needs right now. Their usual favorites work.",
      "together": "Try something new or active, like a hike, a class or a day trip."
    },
    "explainSupporter": {
      "feel": "Estrogen rises as an egg matures. Many people notice more energy, a brighter mood and clearer skin.",
      "supplies": "There is usually nothing extra to plan for in this phase.",
      "checkin": "Mood and energy are often good, so it is an easy time to connect.",
      "plans": "Many people feel energetic and social now, so it is a good time to make plans together."
    }
  },
  "ov": {
    "energy": 5,
    "why": "Estrogen peaks around ovulation, and many people feel their most energetic.",
    "feelTopic": "symptoms",
    "summary": {
      "feel": "Often high energy; maybe a mild one-sided twinge or bloating",
      "eat": "Fruits, vegetables and fiber",
      "move": "Energy is often highest; try a harder workout",
      "sleep": "7 to 9 hours",
      "help": "Energy is often high, so a fun outing could be welcome",
      "snack": "Fresh fruit and veggies",
      "together": "An active outing",
      "supplies": "Nothing special needed right now",
      "checkin": "They are often feeling their best",
      "plans": "Energy is often at its highest. Active plans fit well"
    },
    "explainSelf": {
      "feel": "A surge of luteinizing hormone (LH) releases an egg. Some people feel a brief twinge on one side or notice clear, stretchy discharge.",
      "eat": "Fiber, fruits and vegetables support steady energy and digestion if you feel a little bloated.",
      "move": "Many people feel their strongest around ovulation, so it is a good day for a tougher workout if you feel up to it.",
      "sleep": "Energy is often high, but steady sleep keeps it going into the next phase.",
      "help": "Energy and mood are often high. A brief one-sided twinge is common and usually normal.",
      "snack": "Fresh fruit and veggies are easy go-tos.",
      "together": "An active outing or a social plan often fits well."
    },
    "explainSupporter": {
      "feel": "A surge of luteinizing hormone (LH) releases an egg. Some people feel a brief twinge on one side or a little bloating.",
      "supplies": "There is usually nothing extra to plan for in this phase.",
      "checkin": "Energy and mood are often high around ovulation.",
      "plans": "Many people feel their strongest around ovulation, so active or social plans often fit well."
    }
  },
  "early": {
    "energy": 3,
    "why": "Progesterone rises after ovulation, which can raise appetite.",
    "feelTopic": "cravings",
    "summary": {
      "feel": "Mostly steady, with appetite starting to rise",
      "eat": "Complex carbs like oats, beans and whole grains",
      "move": "Moderate workouts",
      "sleep": "7 to 9 hours",
      "help": "Check in on how they are feeling",
      "snack": "Whole-grain snacks, yogurt",
      "together": "A relaxed activity",
      "supplies": "Nothing special needed yet",
      "checkin": "Check in on how they are feeling",
      "plans": "Energy is usually steady"
    },
    "explainSelf": {
      "feel": "After ovulation, progesterone rises. It can raise body temperature slightly and increase appetite.",
      "eat": "Complex carbs and protein keep blood sugar steady, which can head off cravings later in the cycle.",
      "move": "Moderate exercise like jogging, cycling or strength training usually feels good now.",
      "sleep": "Progesterone can make some people feel sleepier, so listen to your body.",
      "help": "Appetite may start to rise. A quick check-in on how they are feeling goes a long way.",
      "snack": "Filling snacks like whole-grain crackers or yogurt help steady energy.",
      "together": "Something relaxed, like cooking together or a board game."
    },
    "explainSupporter": {
      "feel": "After ovulation, progesterone rises. It can raise body temperature slightly and increase appetite.",
      "supplies": "Their next period is still a week or more away.",
      "checkin": "Appetite may start to rise, and some people feel a little sleepier.",
      "plans": "Energy is usually steady, so most plans work."
    }
  },
  "late": {
    "energy": 2,
    "why": "In the late luteal phase, progesterone and estrogen fall, which is linked to PMS.",
    "feelTopic": "pms",
    "summary": {
      "feel": "Bloating, breast tenderness, cravings or mood changes",
      "eat": "Magnesium and calcium: leafy greens, nuts, yogurt",
      "move": "About 30 minutes, gentle to moderate",
      "sleep": "8 or more hours; sleep is often lighter",
      "help": "Be patient with mood changes; snacks and a quiet night in may help",
      "snack": "Dark chocolate, nuts, yogurt",
      "together": "A movie night or a calm walk",
      "supplies": "Their period may start soon. Make sure products and pain relief are stocked",
      "checkin": "Be patient and gentle if they seem off",
      "plans": "Energy may dip. Calm plans are a safe bet"
    },
    "explainSelf": {
      "feel": "If there is no pregnancy, progesterone and estrogen fall in the days before a period. This drop is linked to PMS: bloating, tender breasts, cravings and mood changes.",
      "eat": "Research links calcium to milder PMS, and magnesium may help with bloating and mood. Cutting back on salt, caffeine and alcohol can also help.",
      "move": "Regular exercise is one of the best-studied ways to ease PMS. Even a short walk counts.",
      "sleep": "Body temperature runs a little higher before a period, which can make sleep lighter. A cool, dark room helps.",
      "help": "Falling hormones can bring PMS. Patience helps, and try not to brush off how they feel as \"just hormones.\"",
      "snack": "Dark chocolate, nuts and yogurt contain magnesium and calcium, which may ease PMS.",
      "together": "A calm night in, a movie, or a gentle walk."
    },
    "explainSupporter": {
      "feel": "If there is no pregnancy, progesterone and estrogen fall in the days before a period. This drop is linked to PMS: bloating, tender breasts, cravings and mood changes.",
      "supplies": "Their period is estimated to start within about a week. Restocking now avoids a last-minute run to the store.",
      "checkin": "Falling hormones can bring PMS. Try not to brush off how they feel as \"just hormones.\"",
      "plans": "Sleep is often lighter and energy lower before a period, so calm plans are a safe bet."
    }
  }
};

// Where each "Why" panel's "Read more" link goes. Rows not listed link to the current phase.
export const TIP_LINKS = {
  "supplies": {
    "path": "basics/products",
    "label": "period products"
  },
  "checkin": {
    "path": "symptoms/pms",
    "label": "PMS and mood"
  },
  "plans": {
    "path": "symptoms/energysleep",
    "label": "Energy & sleep"
  },
  "eat": {
    "path": "symptoms/cravings",
    "label": "Cravings & bloating"
  },
  "snack": {
    "path": "symptoms/cravings",
    "label": "Cravings & bloating"
  },
  "move": {
    "path": "symptoms/energysleep",
    "label": "Energy & sleep"
  },
  "sleep": {
    "path": "symptoms/energysleep",
    "label": "Energy & sleep"
  }
};

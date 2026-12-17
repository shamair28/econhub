/* site/courses.js — the Study Hub site map.
 *
 * Single source of truth for the homepage, the lesson-page side menu, the prev/next
 * chapter links and the "practise this chapter" links. Adding a chapter page means:
 * add it to `chapters` below + add its `_redirects` line. Nothing else links by hand.
 *
 *   courses[].chapters  { n, title, week? }           → page lives at /<code>/ch<n>; week = schedule week it's taught (homepage label)
 *   courses[].tools     interactive prep pages for the course (title/kind/short = text, desc = HTML)
 *       chapters: [1, 2, 3]                            → chapters this tool covers (links to href)
 *       chapters: { 2: [['#/w2', 'Week 2 · §2.1–2.3']] } → per-chapter deep links (href + hash)
 *   events              upcoming tests; shown on the homepage until they are over
 *
 * Course colours live in site.css (--c-<code>).
 */
window.HUB_SITE = {
  courses: [
    {
      code: '1B03', dept: 'ECON',
      title: 'Introductory Microeconomics',
      book: '<em>Microeconomics</em> — Hubbard, O’Brien, Serletis &amp; Childs, 5th Canadian Ed.',
      chapters: [
        { n: 1, title: 'Economics: Foundations and Models', week: 1 },
        { n: 2, title: 'Trade-offs, Comparative Advantage, and the Market System', week: 2 },
        { n: 3, title: 'Where Prices Come From: The Interaction of Supply and Demand', week: 3 },
        { n: 4, title: 'Economic Efficiency, Government Price Setting, and Taxes', week: 4 },
        { n: 6, title: 'Elasticity: The Responsiveness of Demand and Supply', week: 5 },
        { n: 8, title: 'Consumer Choice and Behavioural Economics', week: 6 },
        { n: 9, title: 'Technology, Production, and Costs', week: 7 },
        { n: 10, title: 'Firms in Perfectly Competitive Markets', week: 8 },
        { n: 11, title: 'Monopolistic Competition: The Competitive Model in a More Realistic Setting', week: 9 },
        { n: 12, title: 'Oligopoly: Firms in Less Competitive Markets', week: 10 },
        { n: 13, title: 'Monopoly and Competition Policy', week: 11 },
        { n: 5, title: 'Externalities, Environmental Policy, and Public Goods', week: 12 },
        { n: 15, title: 'Public Choice, Taxes, and the Distribution of Income', week: 12 }
      ],
      tools: [
        {
          href: '/1B03/midterm1', icon: '✎', kind: 'Practice test',
          title: 'Midterm 1 Practice',
          desc: 'Units 1–4 · F22 practice midterm + lecture-slide questions · Unit 4 in-class tax exercise &amp; price-control drills · timed exam mode',
          chapters: [1, 2, 3, 4]
        },
        {
          href: '/1B03/midterm2', icon: '✎', kind: 'Practice test',
          title: 'Midterm 2 Practice',
          desc: 'Units 5–8 · every assigned textbook homework problem (Ch. 6, 8, 9, 10) + lecture-slide &amp; in-class questions · F22 elasticity questions · timed exam mode',
          chapters: [6, 8, 9, 10]
        },
        {
          href: '/1B03/final', icon: '✎', kind: 'Practice test',
          title: 'Final Exam Practice',
          desc: 'All 12 units (cumulative) · new Units 9–12 banks: every Week 9–12 assigned textbook question (Ch. 11, 12, 13, 5, 15) + lecture-slide questions · plus the Midterm 1 &amp; 2 banks · 60-question exam mode, 40% Units 1–5 / 60% Units 6–12 (before / after reading week)',
          chapters: [1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13, 5, 15]
        },
        {
          href: '/1B03/history', icon: '✓', kind: 'Exam review',
          title: 'Economic History: Who Said What',
          short: 'Economic history',
          desc: 'Every economist, book, date and historical episode in Dr. Mang’s 44 lesson videos, including the names the posted PDFs leave out · ranked by likelihood · easy-to-confuse pairs, timeline and self-check',
          chapters: {
            1: [['#u1', 'History · Unit 1']],
            2: [['#u2', 'History · Units 2–3']],
            3: [['#u2', 'History · Units 2–3']],
            8: [['#u6', 'History · Unit 6']],
            12: [['#u10', 'History · Unit 10']],
            5: [['#u12', 'History · Unit 12']]
          }
        },
        {
          href: '/1B03/cram', icon: '✓', kind: 'Exam review',
          title: 'Final Exam Cram: Units 1–12',
          short: 'Final cram',
          desc: 'A three-hour ordered review for the cumulative final · blind spots first (Units 7, 8, 9 and 12), then monopoly and oligopoly, a four-structure comparison, elasticity and consumer choice, and a Units 1–4 refresher · Dr. Mang’s worked numbers, memory aids, rapid-fire checks and the top 20 traps',
          chapters: {
            1: [['#u1-4', 'Final cram · Units 1–4']],
            2: [['#u1-4', 'Final cram · Units 1–4']],
            3: [['#u1-4', 'Final cram · Units 1–4']],
            4: [['#u1-4', 'Final cram · Units 1–4']],
            6: [['#u5', 'Final cram · Unit 5']],
            8: [['#u6', 'Final cram · Unit 6']],
            9: [['#u7', 'Final cram · Unit 7']],
            10: [['#u8', 'Final cram · Unit 8']],
            11: [['#u9', 'Final cram · Unit 9']],
            12: [['#u10', 'Final cram · Unit 10']],
            13: [['#u11', 'Final cram · Unit 11']],
            5: [['#u12', 'Final cram · Unit 12']],
            15: [['#u12', 'Final cram · Unit 12']]
          }
        },
        {
          href: '/1B03/graphs', icon: '↗', kind: 'Graph lab',
          title: 'Graph Lab: Costs to Public Economics',
          short: 'Graph Lab',
          desc: 'Units 7–12 · drag-the-curve labs for cost curves, perfect competition, monopolistic competition, game theory, monopoly regulation, externalities, public goods, tax burden and the Lorenz curve · randomized graph drills with worked answers',
          chapters: {
            9: [['#costs', 'Unit 7 · Costs']],
            10: [['#competition', 'Unit 8 · Perfect competition']],
            11: [['#moncomp', 'Unit 9 · Monopolistic competition']],
            12: [['#oligopoly', 'Unit 10 · Oligopoly']],
            13: [['#monopoly', 'Unit 11 · Monopoly'], ['#compare', 'All four structures']],
            5: [['#public', 'Unit 12 · Externalities & public goods']],
            15: [['#public', 'Unit 12 · Taxes & inequality']]
          }
        }
      ]
    },
    {
      code: '1BB3', dept: 'ECON',
      title: 'Introductory Macroeconomics',
      book: '<em>Macroeconomics</em> — Hubbard, O’Brien, Serletis &amp; Childs, 5th Canadian Ed.',
      chapters: [
        { n: 1, title: 'Economics: Foundations and Models', week: 1 },
        { n: 2, title: 'Trade-offs, Comparative Advantage, and the Market System', week: 1 },
        { n: 3, title: 'Where Prices Come From: The Interaction of Supply and Demand', week: 2 },
        { n: 4, title: 'GDP: Measuring Total Production and Income', week: 3 },
        { n: 5, title: 'Unemployment and Inflation', week: 4 },
        { n: 6, title: 'Economic Growth, the Financial System, and Business Cycles', week: 5 },
        { n: 7, title: 'Long-Run Economic Growth: Sources and Policies', week: 6 },
        { n: 8, title: 'Aggregate Expenditure and Output in the Short Run', week: 7 },
        { n: 9, title: 'Aggregate Demand and Aggregate Supply Analysis', week: 8 },
        { n: 10, title: 'Money, Banks, and the Bank of Canada', week: 10 },
        { n: 11, title: 'Monetary Policy', week: 11 },
        { n: 12, title: 'Fiscal Policy', week: 12 },
        { n: 13, title: 'Inflation, Unemployment, and Bank of Canada Policy', week: 13 }
      ],
      tools: [
        {
          href: '/1BB3/graphs', icon: '↗', kind: 'Graph lab',
          title: 'Graph Lab: Loanable Funds to the Phillips Curve',
          short: 'Graph Lab',
          desc: 'Ch. 6, 8–13 · live labs for loanable funds, the 45° diagram, AD–AS shocks and the dynamic model, money creation, the Bank of Canada’s operating band, monetary policy vs shocks, fiscal multipliers and Phillips curves · randomized drills with worked answers',
          chapters: {
            6: [['#lf', 'Ch 6 · Loanable funds']],
            8: [['#ae', 'Ch 8 · 45° diagram & multiplier']],
            9: [['#adas', 'Ch 9 · AD–AS shocks & dynamic model']],
            10: [['#money', 'Ch 10 · Money creation & quantity theory']],
            11: [['#monetary', 'Ch 11 · Operating band & policy vs shocks']],
            12: [['#fiscal', 'Ch 12 · Multipliers & crowding out']],
            13: [['#phillips', 'Ch 13 · Phillips curves']]
          }
        },
        {
          href: '/1BB3/test1', icon: '✎', kind: 'Practice test',
          title: 'Term Test 1 Practice',
          desc: 'Chapters 1–3 · Practice Test #1 + lecture-slide questions · graph-drawing drills · timed exam mode',
          chapters: [1, 2, 3]
        },
        {
          href: '/1BB3/test2', icon: '✎', kind: 'Practice test',
          title: 'Term Test 2 Practice',
          desc: 'Chapters 4–8 · every end-of-chapter textbook problem (auto-graded, worked answers) + Dr. Letendre’s slide questions · 40-question exam mode with the real 6/6/8/9/11 chapter split',
          chapters: [4, 5, 6, 7, 8]
        },
        {
          href: '/1BB3/final', icon: '✎', kind: 'Practice test',
          title: 'Final Exam Practice',
          desc: 'Chapters 4–12 · the Term Test 2 banks + new Ch. 9–12 textbook problems and Dr. Letendre’s slide and lecture questions (auto-graded, worked answers) · 67-question exam mode with the announced 4/4/5/3/4/14/12/9/12 chapter split',
          chapters: [4, 5, 6, 7, 8, 9, 10, 11, 12]
        },
        {
          href: '/1BB3/cram', icon: '✓', kind: 'Exam review',
          title: 'Final Exam Cram: Ch. 4–12',
          short: 'Final cram',
          desc: 'Part 1: one-hour review of Ch. 9–12 (47 of the 67 questions, Ch. 10 in the most depth) · Part 2: 25-minute crash course on Ch. 4–8 · every formula, memory aid and exam trap · rapid-fire self-checks · top traps for the last 5 minutes',
          chapters: {
            4: [['#ch4', 'Final cram · Ch. 4']],
            5: [['#ch5', 'Final cram · Ch. 5']],
            6: [['#ch6', 'Final cram · Ch. 6']],
            7: [['#ch7', 'Final cram · Ch. 7']],
            8: [['#ch8', 'Final cram · Ch. 8']],
            9: [['#ch9', 'Final cram · Ch. 9']],
            10: [['#ch10', 'Final cram · Ch. 10']],
            11: [['#ch11', 'Final cram · Ch. 11']],
            12: [['#ch12', 'Final cram · Ch. 12']]
          }
        }
      ]
    },
    {
      code: '1BA3', dept: 'COMM',
      title: 'Organizational Behaviour',
      book: '<em>Organizational Behaviour</em> — Johns &amp; Saks, 13th Ed.',
      chapters: [
        { n: 1, title: 'Organizational Behaviour and Management' },
        { n: 2, title: 'Personality and Learning' },
        { n: 3, title: 'Perception, Attribution, and Diversity' },
        { n: 4, title: 'Values, Attitudes, and Work Behaviour' },
        { n: 5, title: 'Theories of Work Motivation' },
        { n: 6, title: 'Motivation in Practice' },
        { n: 7, title: 'Groups and Teamwork' },
        { n: 8, title: 'Social Influence, Socialization, and Organizational Culture' },
        { n: 9, title: 'Leadership' },
        { n: 10, title: 'Communication' },
        { n: 11, title: 'Decision Making' }
      ],
      tools: [
        {
          href: '/1BA3/final', icon: '✎', kind: 'Practice test',
          title: 'Final Exam Practice',
          desc: 'Ch. 7–9, 11.6–11.7, 12–15 · the chapter test bank (re-checked against the 13th ed.) + hub-written Ch. 15 + SME self-quiz · 100-question exam mode weighted like the real final',
          chapters: [7, 8, 9, 11, 12, 13, 14, 15]
        },
        {
          href: '/1BA3/cram', icon: '✓', kind: 'Exam review',
          title: 'Final Exam Cram',
          short: 'Final cram',
          desc: 'About 2½ hours on Ch. 7–9, 11.6–11.7, 12–15 in exam-weight order · what the test bank asks most · slide-only lists and slide-vs-text traps · rapid-fire checks',
          chapters: {
            7: [['#groups', 'Final cram · Groups & teams']],
            8: [['#culture', 'Final cram · Culture & socialization']],
            9: [['#leadership', 'Final cram · Leadership']],
            11: [['#groups', 'Final cram · §11.6–11.7']]
          }
        },
        {
          href: '/1BA3/midterm', icon: '✎', kind: 'Practice test',
          title: 'Midterm Practice',
          desc: 'Ch. 1–6, 10, 11.1–11.5 · Dr. Kassaye’s sample questions + the chapter test bank (re-checked against the 12th ed.) + SME self-quiz · 100-question exam mode weighted like the real midterm',
          chapters: [1, 2, 3, 4, 5, 6, 10, 11]
        },
        {
          href: '/1BA3/takeaways', icon: '✓', kind: 'Exam review',
          title: 'Top Twelve Takeaways',
          short: 'Takeaways',
          desc: 'Dr. Kassaye’s 72 midterm review questions (12 per topic) with model answers from his slides and the textbook · exam traps · tick off what you know',
          /* the takeaways are organized by teaching week, like the SME hub */
          chapters: {
            1: [['#w1', 'Week 1']],
            2: [['#w2', 'Week 2 · §2.1–2.3'], ['#w4', 'Week 4 · §2.4–2.8']],
            3: [['#w3', 'Week 3']],
            4: [['#w2', 'Week 2']],
            5: [['#w2', 'Week 2 · §5.2'], ['#w4', 'Week 4']],
            6: [['#w4', 'Week 4']],
            10: [['#w5c', 'Week 5 · Communication']],
            11: [['#w5dm', 'Week 5 · Decision Making']]
          }
        },
        {
          href: '/1BA3/testbank', icon: '☰', kind: 'Answer key',
          title: 'Test Bank Answer Key',
          short: 'Answer key',
          desc: 'Every chapter test-bank question with its answer and explanation · midterm or final · group by chapter or teaching week · search · hide answers to self-test',
          chapters: {
            1: [['?exam=midterm&by=chapter#ch1', 'Ch. 1']], 2: [['?exam=midterm&by=chapter#ch2', 'Ch. 2']], 3: [['?exam=midterm&by=chapter#ch3', 'Ch. 3']],
            4: [['?exam=midterm&by=chapter#ch4', 'Ch. 4']], 5: [['?exam=midterm&by=chapter#ch5', 'Ch. 5']], 6: [['?exam=midterm&by=chapter#ch6', 'Ch. 6']],
            7: [['?exam=final&by=chapter#ch7', 'Ch. 7']], 8: [['?exam=final&by=chapter#ch8', 'Ch. 8']], 9: [['?exam=final&by=chapter#ch9', 'Ch. 9']],
            10: [['?exam=midterm&by=chapter#ch10', 'Ch. 10']],
            11: [['?exam=midterm&by=chapter#ch11', 'Midterm · §11.1–11.5'], ['?exam=final&by=chapter#ch11', 'Final · §11.6–11.7']],
            12: [['?exam=final&by=chapter#ch12', 'Ch. 12']], 13: [['?exam=final&by=chapter#ch13', 'Ch. 13']],
            14: [['?exam=final&by=chapter#ch14', 'Ch. 14']], 15: [['?exam=final&by=chapter#ch15', 'Ch. 15']]
          }
        },
        {
          href: '/1BA3/sme', icon: '★', kind: 'Assignment prep',
          title: 'Group Assignment SME Prep',
          short: 'SME Prep',
          desc: 'Weeks 1–9 · pick your week · key concepts, traps &amp; memory aids · flashcards · self-quiz · timed answer practice',
          /* same chapter ↔ week map as the SME page's own side menu (1BA3/sme/sme.js) */
          chapters: {
            1: [['#/w1', 'Week 1']],
            2: [['#/w2', 'Week 2 · §2.1–2.3'], ['#/w4', 'Week 4 · §2.4–2.8']],
            3: [['#/w3', 'Week 3']],
            4: [['#/w2', 'Week 2']],
            5: [['#/w2', 'Week 2 · §5.2'], ['#/w4', 'Week 4 · §5.1, 5.3–5.6']],
            6: [['#/w4', 'Week 4']],
            7: [['#/w7', 'Week 7']],
            8: [['#/w8', 'Week 8']],
            9: [['#/w9', 'Week 9']],
            10: [['#/w5', 'Week 5']],
            11: [['#/w5', 'Week 5 · §11.1–11.5'], ['#/w7', 'Week 7 · §11.6–11.7']]
          }
        }
      ]
    },
    {
      code: '1ME3', dept: 'ECON',
      title: 'Introduction to Mathematical Economics',
      book: '<em>Mathematics for Economists</em> — Pemberton &amp; Rau, 4th Ed.',
      chapters: [
        { n: 1, title: 'Linear Equations' },
        { n: 2, title: 'Linear Inequalities' },
        { n: 3, title: 'Sets and Functions' },
        { n: 4, title: 'Quadratics, Indices and Logarithms' },
        { n: 5, title: 'Sequences, Series and Limits' }
      ],
      tools: []
    }
  ],

  /* Fall 2026 dates from the official course outlines. Local (Hamilton) time. */
  events: [
    { course: '1BB3', title: 'Term Test 1', start: '2026-09-26T09:00', end: '2026-09-26T10:00', scope: 'Ch. 1–3', tool: '/1BB3/test1' },
    { course: '1B03', title: 'Midterm Test 1', start: '2026-10-03T12:30', scope: 'Units 1–4 (Ch. 1–4)', tool: '/1B03/midterm1' },
    { course: '1BA3', title: 'Midterm', start: '2026-10-29T19:30', end: '2026-10-29T21:30', scope: 'Ch. 1–6, 10, 11.1–11.5', tool: '/1BA3/midterm' },
    { course: '1BB3', title: 'Term Test 2', start: '2026-11-07T09:00', end: '2026-11-07T10:20', scope: 'Ch. 4–8', tool: '/1BB3/test2' },
    { course: '1B03', title: 'Midterm Test 2', start: '2026-11-07T12:30', scope: 'Units 5–8 (Ch. 6, 8, 9, 10)', tool: '/1B03/midterm2' },
    { course: '1BA3', title: 'Final Exam', start: '2026-12-18T19:30', end: '2026-12-18T21:30', scope: 'Ch. 7–9, 11.6–11.7, 12–15', tool: '/1BA3/final' }
  ]
};

// Team activity suggestions for a group of members the lead picks, ranked by how well each activity
// fits the group's combined results. Every suggestion carries the reasons (criteria) that triggered it.
// All text is original to this app. Rules are simple heuristics, a starting point for the lead's judgment.
import { STYLES, discProfile } from './assessments/disc.js';
import { DIMS, POLES, typeProfile } from './assessments/type.js';
import { TRAITS } from './assessments/big5.js';
import { DISC, POLE, TRAIT } from './guidance.js';

const L = (ar, en) => ({ ar, en });

/** The selection's combined results: counts per DISC style, per type letter, and Big Five averages. */
export function groupProfile(members) {
  const withDisc = members.filter((m) => m.results?.disc);
  const withType = members.filter((m) => m.results?.type);
  const withBig5 = members.filter((m) => m.results?.big5);

  const primary = { D: 0, I: 0, S: 0, C: 0 };
  const present = { D: 0, I: 0, S: 0, C: 0 }; // primary or secondary
  for (const m of withDisc) {
    const p = discProfile(m.results.disc);
    primary[p.primary] += 1;
    present[p.primary] += 1;
    if (p.secondary) present[p.secondary] += 1;
  }

  const letters = {};
  for (const d of DIMS) for (const l of POLES[d]) letters[l] = 0;
  for (const m of withType) {
    for (const d of typeProfile(m.results.type).dims) if (!d.balanced) letters[d.letter] += 1;
  }

  const avg = {};
  for (const t of TRAITS) {
    avg[t] = withBig5.length ? Math.round(withBig5.reduce((s, m) => s + (Number(m.results.big5[t]) || 0), 0) / withBig5.length) : null;
  }

  return {
    size: members.length,
    disc: { n: withDisc.length, primary, present, styles: STYLES.filter((s) => primary[s] > 0).length },
    type: { n: withType.length, letters },
    big5: { n: withBig5.length, avg },
  };
}

// ---------- Criteria: each returns a reason { src, text, weight } or null ----------
const fill = (pair, vars) => {
  const out = {};
  for (const lang of ['ar', 'en']) {
    let s = pair[lang];
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, typeof v === 'object' ? v[lang] : String(v));
    out[lang] = s;
  }
  return out;
};

/** At least `min` share of those with DISC results have this as their main style. */
const discMain = (style, min = 0.4, weight = 2) => (p) => {
  const { n, primary } = p.disc;
  const k = primary[style];
  if (n < 2 || !k || k / n < min) return null;
  return { src: 'DISC', weight, text: fill(L('{k} من {n} أسلوبهم الأساسي {name}', '{k} of {n} have {name} as their main style'), { k, n, name: DISC[style].name }) };
};

/** No one has this style as main or secondary. */
const discMissing = (style, weight = 1) => (p) => {
  if (p.disc.n < 3 || p.disc.present[style]) return null;
  return { src: 'DISC', weight, text: fill(L('لا أحد في المجموعة يميل إلى {name}', 'No one in the group leans toward {name}'), { name: DISC[style].name }) };
};

/** The group mixes at least `min` different main styles. */
const discVaried = (min = 3, weight = 2) => (p) => {
  if (p.disc.styles < min) return null;
  return { src: 'DISC', weight, text: fill(L('المجموعة تجمع {k} أساليب DISC مختلفة', 'The group mixes {k} different DISC styles'), { k: p.disc.styles }) };
};

/** At least `min` share of those with type results clearly lean toward this letter. */
const leans = (letter, min = 0.5, weight = 2) => (p) => {
  const { n, letters } = p.type;
  const k = letters[letter];
  if (n < 2 || !k || k / n < min) return null;
  return { src: 'Type', weight, text: fill(L('{k} من {n} يميلون إلى {name}', '{k} of {n} lean toward {name}'), { k, n, name: POLE[letter].name }) };
};

/** Both letters of a dichotomy are clearly represented. */
const split = (dim, weight = 2) => (p) => {
  const { n, letters } = p.type;
  const [a, b] = POLES[dim];
  if (n < 2 || !letters[a] || !letters[b] || letters[a] / n < 0.25 || letters[b] / n < 0.25) return null;
  return { src: 'Type', weight, text: fill(L('المجموعة منقسمة بين {a} ({ka}) و{b} ({kb})', 'The group is split between {a} ({ka}) and {b} ({kb})'), { a: POLE[a].name, b: POLE[b].name, ka: letters[a], kb: letters[b] }) };
};

const traitAbove = (trait, min, weight = 2) => (p) => {
  const v = p.big5.avg[trait];
  if (p.big5.n < 2 || v == null || v <= min) return null;
  return { src: 'Big Five', weight, text: fill(L('متوسط {name} في المجموعة مرتفع ({v})', 'The group’s average {name} is high ({v})'), { name: TRAIT[trait].name, v }) };
};

const traitBelow = (trait, max, weight = 2) => (p) => {
  const v = p.big5.avg[trait];
  if (p.big5.n < 2 || v == null || v >= max) return null;
  return { src: 'Big Five', weight, text: fill(L('متوسط {name} في المجموعة منخفض ({v})', 'The group’s average {name} is low ({v})'), { name: TRAIT[trait].name, v }) };
};

// ---------- Catalogue ----------
// min/max: group size the activity works for. fits: criteria; the activity is suggested when any fires.
export const ACTIVITIES = [
  {
    id: 'brainwriting',
    title: L('عصف ذهني صامت', 'Silent brainstorm (brainwriting)'),
    format: L('45 دقيقة · حضوري أو عن بُعد', '45 min · in person or remote'),
    what: L('يكتب كل شخص أفكاره وحده أولاً، ثم تُجمع وتُناقش. يتساوى فيه الصوت الهادئ والصوت العالي.', 'Everyone writes ideas alone first, then the ideas are pooled and discussed. Quiet and loud voices count the same.'),
    steps: [
      L('أرسل السؤال أو المشكلة قبل يوم.', 'Send the question or problem a day ahead.'),
      L('10 دقائق كتابة فردية صامتة، فكرة في كل بطاقة.', '10 minutes of silent, individual writing, one idea per card.'),
      L('اجمع البطاقات بلا أسماء وصنّفها معاً.', 'Pool the cards without names and cluster them together.'),
      L('صوّتوا بالنقاط، ثم ناقشوا الأفكار الثلاث الأولى.', 'Dot-vote, then discuss the top three.'),
    ],
    tip: L('لا تسمح بالتعليق على أي فكرة قبل انتهاء وقت الكتابة.', 'Allow no comments on any idea until writing time is over.'),
    min: 3, max: 20,
    fits: [leans('I', 0.5), traitBelow('E', 45), split('EI'), discMain('D', 0.34, 1)],
  },
  {
    id: 'lean-coffee',
    title: L('نقاش مفتوح بجدول يختاره الفريق (Lean Coffee)', 'Lean Coffee'),
    format: L('60 دقيقة · حضوري', '60 min · in person'),
    what: L('نقاش بلا جدول مسبق: يقترح الجميع مواضيع، ويصوّتون، ويناقشون كل موضوع لوقت محدد.', 'A meeting with no fixed agenda: everyone proposes topics, votes, and discusses each for a fixed time.'),
    steps: [
      L('كل شخص يكتب موضوعين أو ثلاثة.', 'Everyone writes two or three topics.'),
      L('تصويت سريع لترتيب المواضيع.', 'A quick vote orders the topics.'),
      L('8 دقائق لكل موضوع، ثم إبهام لأعلى أو لأسفل للاستمرار.', '8 minutes per topic, then thumbs up or down to continue.'),
      L('سجّل قراراً أو خطوة تالية لكل موضوع.', 'Record a decision or next step for each topic.'),
    ],
    tip: L('عيّن من يراقب الوقت ومن يكتب الخطوات التالية.', 'Name a timekeeper and someone to write down next steps.'),
    min: 3, max: 12,
    fits: [leans('E', 0.5), discMain('I', 0.3), traitAbove('E', 60), leans('N', 0.5, 1)],
  },
  {
    id: 'demo-hour',
    title: L('ساعة عروض: أرِنا ما بنيت', 'Show-and-tell demo hour'),
    format: L('60 دقيقة · شهرياً', '60 min · monthly'),
    what: L('يعرض كل متطوع شيئاً بناه أو تعلمه في 5 دقائق. تقدير علني للعمل وتبادل للمعرفة.', 'Volunteers each show something they built or learned in 5 minutes. Visible recognition plus knowledge sharing.'),
    steps: [
      L('افتح قائمة تسجيل قبل أسبوع.', 'Open a sign-up list a week ahead.'),
      L('5 دقائق عرض و3 دقائق أسئلة لكل شخص.', '5 minutes to show and 3 for questions per person.'),
      L('اختم بشكر محدد لكل عارض.', 'Close with specific thanks to each presenter.'),
    ],
    tip: L('اسمح بالعرض المسجّل أو المكتوب لمن لا يحب الوقوف أمام الجميع.', 'Allow a recorded or written demo for anyone who would rather not present live.'),
    min: 3, max: 30,
    fits: [discMain('I', 0.3), traitAbove('O', 60), leans('E', 0.5, 1), leans('F', 0.5, 1)],
  },
  {
    id: 'bug-bash',
    title: L('صيد الأخطاء بلوحة نقاط', 'Bug bash with a scoreboard'),
    format: L('2–3 ساعات · قبل إطلاق', '2–3 hours · before a release'),
    what: L('ثنائيات تطارد الأخطاء في ميزة قادمة، بنقاط حسب الخطورة ولوحة نتائج مرئية.', 'Pairs hunt bugs in an upcoming feature, scored by severity on a visible leaderboard.'),
    steps: [
      L('حدّد النطاق وبيئة الاختبار وطريقة التسجيل.', 'Set the scope, test environment and how to log findings.'),
      L('شكّل ثنائيات تجمع شخصاً دقيقاً مع شخص سريع.', 'Form pairs that put a careful person with a fast one.'),
      L('نقاط حسب الخطورة، وجائزة رمزية للأعلى.', 'Points by severity, and a small prize for the top pair.'),
      L('فرز الأخطاء معاً في آخر 30 دقيقة.', 'Triage the findings together in the last 30 minutes.'),
    ],
    tip: L('كافئ جودة التقرير لا عدده فقط.', 'Reward the quality of a report, not only the count.'),
    min: 3, max: 20,
    fits: [discMain('D', 0.3), discMain('C', 0.3), traitAbove('C', 60, 1), leans('S', 0.5, 1)],
  },
  {
    id: 'review-clinic',
    title: L('عيادة مراجعة الكود', 'Code review clinic'),
    format: L('60 دقيقة · كل أسبوعين', '60 min · every two weeks'),
    what: L('يراجع الفريق معاً طلب دمج حقيقياً، ويتفقون على ما يستحق التعليق وما لا يستحق.', 'The team reviews a real pull request together and agrees on what is worth a comment and what is not.'),
    steps: [
      L('اختر طلب دمج متوسط الحجم بموافقة صاحبه.', 'Pick a medium-sized pull request, with its author’s agreement.'),
      L('15 دقيقة مراجعة فردية، ثم مقارنة التعليقات.', '15 minutes of individual review, then compare comments.'),
      L('صنّفوا التعليقات: يجب، يُستحسن، ذوق شخصي.', 'Sort comments into must, should, and personal taste.'),
      L('حدّثوا دليل المراجعة بما اتفقتم عليه.', 'Update your review guide with what you agreed.'),
    ],
    tip: L('ابدأ بكود القائد أو بكود متطوع، لا بكود أحدث شخص في الفريق.', 'Start with the lead’s code or a volunteer’s, not the newest person’s.'),
    min: 2, max: 10,
    fits: [discMain('C', 0.3), traitBelow('C', 45), leans('T', 0.5, 1), discMissing('C')],
  },
  {
    id: 'premortem',
    title: L('تشريح مسبق للمشروع القادم', 'Pre-mortem on the next project'),
    format: L('45 دقيقة · قبل البدء', '45 min · before kickoff'),
    what: L('تخيّلوا أن المشروع فشل بعد ستة أشهر، واكتبوا لماذا. يحوّل القلق إلى قائمة مخاطر وخطط.', 'Imagine the project failed six months from now and write down why. Turns worry into a list of risks and plans.'),
    steps: [
      L('«مرّت ستة أشهر وفشل المشروع. ما الذي حدث؟»', '“Six months on, the project failed. What happened?”'),
      L('10 دقائق كتابة فردية للأسباب.', '10 minutes writing reasons individually.'),
      L('اجمعوا الأسباب ورتّبوها حسب الاحتمال والأثر.', 'Pool the reasons and rank them by likelihood and impact.'),
      L('لكل خطر كبير: إشارة مبكرة ومالك وخطوة وقائية.', 'For each big risk: an early signal, an owner and a preventive step.'),
    ],
    tip: L('اجعل الحديث عن المشروع لا عن الأشخاص.', 'Keep the talk about the project, not about people.'),
    min: 2, max: 15,
    fits: [traitBelow('ES', 45), discMain('C', 0.3, 1), discMain('S', 0.3, 1), discMissing('C'), leans('J', 0.5, 1)],
  },
  {
    id: 'hack-day',
    title: L('يوم ابتكار حر', 'Hack day'),
    format: L('يوم كامل · كل ربع سنة', 'Full day · quarterly'),
    what: L('يوم يبني فيه كل فريق صغير فكرة يختارها، ثم تُعرض النتائج آخر اليوم.', 'A day where small groups build an idea of their choice, then show the results at the end.'),
    steps: [
      L('اجمع الأفكار قبل أسبوع وشكّل فرقاً من 2–4.', 'Collect ideas a week ahead and form groups of 2–4.'),
      L('قاعدة واحدة: شيء يعمل يُعرض في 3 دقائق.', 'One rule: something working, shown in 3 minutes.'),
      L('عروض آخر اليوم وتصويت على ما يستحق المتابعة.', 'End-of-day demos and a vote on what deserves follow-up.'),
    ],
    tip: L('حدّد مسبقاً ماذا يحدث للأفكار الفائزة، حتى لا تموت بعد اليوم.', 'Decide up front what happens to winning ideas so they don’t die after the day.'),
    min: 2, max: 40,
    fits: [leans('P', 0.5), leans('N', 0.5), traitAbove('O', 65), discMain('I', 0.3, 1), discMain('D', 0.3, 1)],
  },
  {
    id: 'working-agreement',
    title: L('ميثاق عمل الفريق', 'Team working agreement'),
    format: L('90 دقيقة · مرة ثم مراجعة ربعية', '90 min · once, reviewed quarterly'),
    what: L('يتفق الفريق كتابياً على قواعد العمل: الاجتماعات، والمواعيد، والمراجعات، وطريقة الاعتراض.', 'The team agrees in writing on how it works: meetings, deadlines, reviews, and how to disagree.'),
    steps: [
      L('اختر 4–5 محاور: التخطيط، التواصل، القرار، الخلاف، أوقات التركيز.', 'Pick 4–5 areas: planning, communication, decisions, disagreement, focus time.'),
      L('لكل محور: ما الذي ينفعنا وما الذي يزعجنا؟', 'For each: what works for us, and what bothers us?'),
      L('اكتبوا قاعدة واضحة لكل محور ووافقوا عليها جميعاً.', 'Write one clear rule per area and get everyone’s agreement.'),
      L('علّقوها حيث يراها الجميع، وراجعوها كل ربع سنة.', 'Post it where everyone sees it, and review it every quarter.'),
    ],
    tip: L('اسأل كل شخص عن رأيه بالترتيب حتى لا يكتب الميثاقَ أعلى الأصوات.', 'Go round the room so the loudest voices don’t write the agreement alone.'),
    min: 3, max: 15,
    fits: [split('JP'), split('TF'), discVaried(3), traitBelow('A', 45, 1)],
  },
  {
    id: 'styles-map',
    title: L('خريطة أساليب العمل', 'Working-styles map'),
    format: L('60 دقيقة · حضوري', '60 min · in person'),
    what: L('يشارك كل شخص، باختياره، أسلوبه وما يساعده على العمل، ويضعه الفريق على خريطة واحدة.', 'Each person shares, by choice, their style and what helps them work, and the team puts it on one map.'),
    steps: [
      L('كل شخص يكمل: «أعمل أفضل عندما…» و«يزعجني…».', 'Everyone completes: “I work best when…” and “It frustrates me when…”.'),
      L('ارسموا الأساليب على مربع DISC بأسماء من يرغب.', 'Plot styles on a DISC square, with names for those who agree.'),
      L('ناقشوا ثنائيات الاحتكاك وكيف تتجاوزونها.', 'Discuss friction pairs and how to work around them.'),
    ],
    tip: L('المشاركة اختيارية تماماً: لا تعرض نتيجة أحد دون إذنه.', 'Sharing is fully optional: never show anyone’s result without their permission.'),
    min: 3, max: 15,
    fits: [discVaried(3, 3), split('EI', 1), split('TF', 1)],
  },
  {
    id: 'appreciation',
    title: L('جولة تقدير', 'Appreciation round'),
    format: L('15 دقيقة · آخر كل سبرنت', '15 min · end of each sprint'),
    what: L('يشكر كل شخص زميلاً على شيء محدد فعله في الفترة الماضية.', 'Everyone thanks a colleague for something specific they did in the last period.'),
    steps: [
      L('كل شخص يختار زميلاً وموقفاً محدداً.', 'Each person picks one colleague and one specific moment.'),
      L('جملة واحدة: ماذا فعل، وما أثره.', 'One sentence: what they did, and what difference it made.'),
      L('يمكن أن تكون مكتوبة على لوحة مشتركة بدلاً من الكلام.', 'It can be written on a shared board instead of spoken.'),
    ],
    tip: L('تأكد أن لا أحد يُنسى: تابع من لم يُذكر منذ مدة.', 'Make sure no one is forgotten: keep track of who hasn’t been mentioned in a while.'),
    min: 3, max: 25,
    fits: [leans('F', 0.5), discMain('S', 0.3), traitBelow('ES', 45, 1), discMissing('I')],
  },
  {
    id: 'red-team',
    title: L('مراجعة بمحامي الشيطان', 'Devil’s-advocate design review'),
    format: L('45 دقيقة · لكل تصميم مهم', '45 min · per important design'),
    what: L('يُكلَّف شخص أو اثنان رسمياً بمهاجمة التصميم. يصبح الاعتراض دوراً لا خلافاً شخصياً.', 'One or two people are formally assigned to attack a design. Disagreement becomes a role, not a personal conflict.'),
    steps: [
      L('عرض التصميم في 10 دقائق.', 'Present the design in 10 minutes.'),
      L('المكلّفون يعرضون أقوى ثلاثة اعتراضات.', 'The assigned critics give their three strongest objections.'),
      L('الجميع يضيف، ثم يُقرر: نغيّر، أو نقبل الخطر، أو نختبر.', 'Everyone adds, then decide: change, accept the risk, or test.'),
    ],
    tip: L('بدّل الدور بين الأشخاص، وابدأ بمن يتجنب الخلاف عادةً.', 'Rotate the role, and start with people who usually avoid conflict.'),
    min: 3, max: 12,
    fits: [traitAbove('A', 65), discMain('S', 0.4), leans('F', 0.6, 1), discMissing('D')],
  },
  {
    id: 'architecture-kata',
    title: L('تمرين تصميم معماري (Kata)', 'Architecture kata'),
    format: L('90 دقيقة · شهرياً', '90 min · monthly'),
    what: L('فرق صغيرة تصمم نظاماً لمتطلبات خيالية في وقت محدد، ثم تقارن الحلول.', 'Small groups design a system for made-up requirements in a fixed time, then compare solutions.'),
    steps: [
      L('بطاقة متطلبات قصيرة بقيود واضحة.', 'A short requirements card with clear constraints.'),
      L('40 دقيقة تصميم في فرق من 2–4.', '40 minutes of design in groups of 2–4.'),
      L('عرض 5 دقائق لكل فريق، ونقد مبني على المقايضات.', '5-minute presentation per group, critique focused on trade-offs.'),
    ],
    tip: L('امزج في كل فريق صاحب الصورة الكبيرة مع صاحب التفاصيل.', 'Put a big-picture person and a detail person in each group.'),
    min: 4, max: 20,
    fits: [leans('N', 0.5), leans('T', 0.5, 1), traitAbove('O', 60, 1), discMain('D', 0.3, 1), split('SN', 1)],
  },
  {
    id: 'mob-refactor',
    title: L('برمجة جماعية على تحسين حقيقي', 'Mob programming on a real refactor'),
    format: L('2 ساعة · كل أسبوعين', '2 hours · every two weeks'),
    what: L('شاشة واحدة ولوحة مفاتيح واحدة تنتقل كل 10 دقائق. عمل عملي ملموس يبني الثقة والمعرفة المشتركة.', 'One screen and one keyboard that rotates every 10 minutes. Concrete, hands-on work that builds trust and shared knowledge.'),
    steps: [
      L('اختر جزءاً من الكود يعرف الجميع ألمه.', 'Pick a piece of code whose pain everyone knows.'),
      L('سائق واحد على اللوحة والبقية يوجّهون، والدور يتنقل.', 'One driver at the keyboard, the rest navigate, roles rotate.'),
      L('اختم بخمس دقائق: ماذا تعلمنا؟', 'Close with five minutes: what did we learn?'),
    ],
    tip: L('ابدأ بمهمة صغيرة تنتهي في الجلسة نفسها.', 'Start with a small task that finishes within the session.'),
    min: 3, max: 6,
    fits: [leans('S', 0.5), discMain('S', 0.3), discMain('C', 0.3, 1), traitBelow('E', 45, 1)],
  },
  {
    id: 'written-retro',
    title: L('مراجعة سبرنت تبدأ بالكتابة', 'Written-first retrospective'),
    format: L('45 دقيقة · آخر كل سبرنت', '45 min · end of each sprint'),
    what: L('يكتب الجميع ملاحظاتهم قبل الاجتماع، بلا أسماء إن رغبوا، ثم يناقش الفريق الأنماط المتكررة.', 'Everyone writes their notes before the meeting, anonymously if they like, then the team discusses recurring themes.'),
    steps: [
      L('لوحة مشتركة: استمر، توقف، ابدأ. تُفتح قبل يومين.', 'A shared board: keep, stop, start. Open it two days ahead.'),
      L('في الاجتماع: صنّفوا، ثم صوّتوا على أهم موضوعين.', 'In the meeting: cluster, then vote on the top two themes.'),
      L('خطوة واحدة بمالك وموعد لكل موضوع.', 'One step with an owner and a date for each theme.'),
    ],
    tip: L('ابدأ الاجتماع التالي بمتابعة خطوات المرة الماضية.', 'Open the next one by checking last time’s steps.'),
    min: 3, max: 15,
    fits: [leans('I', 0.5, 1), traitBelow('ES', 45), discMain('S', 0.3, 1), traitBelow('A', 45, 1), discMain('C', 0.3, 1)],
  },
  {
    id: 'learning-lunch',
    title: L('غداء تعلّم', 'Learning lunch'),
    format: L('45 دقيقة · كل أسبوعين', '45 min · every two weeks'),
    what: L('شخص يقدّم موضوعاً تقنياً قصيراً أثناء الغداء، والبقية يسألون. المقدّم يتغير كل مرة.', 'One person gives a short tech talk over lunch and the others ask questions. The speaker rotates.'),
    steps: [
      L('قائمة مواضيع يقترحها الجميع.', 'A topic list everyone contributes to.'),
      L('20 دقيقة عرض، و20 دقيقة نقاش.', '20 minutes of talk, 20 of discussion.'),
      L('شارك المواد بعدها في مكان واحد.', 'Share the materials afterwards in one place.'),
    ],
    tip: L('لمن يتجنب التجديد: ابدأ بمواضيع تحل مشكلة يعيشها الفريق الآن.', 'For people wary of novelty: start with topics that solve a problem the team has today.'),
    min: 3, max: 30,
    fits: [traitAbove('O', 60), leans('N', 0.5, 1), traitBelow('O', 45, 1), discMain('I', 0.3, 1)],
  },
  {
    id: 'pair-rotation',
    title: L('أسبوع تبديل الثنائيات', 'Pair rotation week'),
    format: L('أسبوع · ساعة يومياً', 'One week · an hour a day'),
    what: L('كل يوم يعمل كل شخص ساعة مع زميل مختلف. يبني العلاقات بهدوء ودون أضواء.', 'Each day, everyone spends an hour working with a different colleague. Builds relationships quietly, without a spotlight.'),
    steps: [
      L('جدول ثنائيات يتغير يومياً، يمزج الأساليب المختلفة.', 'A pairing schedule that changes daily and mixes different styles.'),
      L('كل ثنائي يختار مهمة حقيقية من السبرنت.', 'Each pair picks a real task from the sprint.'),
      L('سؤال واحد آخر الأسبوع: ما الذي تعلمته من زميل؟', 'One question at the end of the week: what did you learn from a colleague?'),
    ],
    tip: L('اجمع الأساليب المتباعدة في ثنائيات، وأعطهم نصيحة ثنائيهم من صفحة كل عضو.', 'Pair distant styles, and give them their pairing tip from each member’s page.'),
    min: 4, max: 20,
    fits: [discVaried(3), traitBelow('E', 45), leans('I', 0.5, 1), traitBelow('A', 45, 1), discMain('S', 0.3, 1)],
  },
  {
    id: 'decision-drill',
    title: L('تمرين القرار المحدد بوقت', 'Time-boxed decision drill'),
    format: L('30 دقيقة · حسب الحاجة', '30 min · as needed'),
    what: L('قرار حقيقي معلّق يُحسم في 30 دقيقة بمعايير متفق عليها مسبقاً.', 'A real pending decision settled in 30 minutes, against criteria agreed in advance.'),
    steps: [
      L('اكتبوا المعايير ووزنها قبل مناقشة الخيارات.', 'Write the criteria and their weight before discussing options.'),
      L('قيّموا الخيارات بسرعة على المعايير.', 'Score the options quickly against the criteria.'),
      L('قرار واضح بمالك، ومتى نراجعه إن احتجنا.', 'A clear decision with an owner, and when to revisit it if needed.'),
    ],
    tip: L('ذكّر الجميع أن معظم القرارات قابلة للتراجع.', 'Remind everyone that most decisions are reversible.'),
    min: 2, max: 12,
    fits: [discMain('C', 0.4), discMain('S', 0.4, 1), discMissing('D', 2), split('TF', 1)],
  },
  {
    id: 'puzzle-challenge',
    title: L('تحدي ألغاز أو غرفة هروب', 'Puzzle or escape-room challenge'),
    format: L('90 دقيقة · خارج العمل', '90 min · off-site'),
    what: L('مسابقة جماعية بوقت محدد. حماس وتعاون، وتكشف من يقود ومن يلاحظ التفاصيل.', 'A timed team challenge. Energy and cooperation, and it shows who leads and who notices details.'),
    steps: [
      L('فرق من 3–5 تمزج الأساليب.', 'Groups of 3–5 that mix styles.'),
      L('بعد التحدي: 10 دقائق عن كيف عملنا كفريق.', 'Afterwards: 10 minutes on how we worked as a team.'),
    ],
    tip: L('اختر نشاطاً لا يحرج أحداً جسدياً أو اجتماعياً، واجعله اختيارياً.', 'Pick something that embarrasses no one physically or socially, and keep it optional.'),
    min: 3, max: 25,
    fits: [discMain('D', 0.3), discMain('I', 0.3), leans('E', 0.5, 1), leans('P', 0.5, 1), traitAbove('E', 60, 1)],
  },
];

/**
 * Activities that fit this group, best first: [{ activity, score, reasons }].
 * Only activities whose size range includes the group and at least one criterion fires are returned.
 */
export function suggestActivities(members) {
  const p = groupProfile(members);
  const out = [];
  ACTIVITIES.forEach((a, order) => {
    if (p.size < a.min || p.size > a.max) return;
    const reasons = a.fits.map((f) => f(p)).filter(Boolean);
    if (!reasons.length) return;
    const score = reasons.reduce((s, r) => s + r.weight, 0);
    out.push({ activity: a, score, reasons: reasons.sort((x, y) => y.weight - x.weight), order });
  });
  out.sort((x, y) => y.score - x.score || x.order - y.order);
  return out.map(({ order, ...rest }) => rest);
}

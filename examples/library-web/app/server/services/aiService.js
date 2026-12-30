// يرسل السؤال مع قائمة الكتب إلى خدمة ذكاء اصطناعي خارجية ويرجع نص الجواب
exports.answer = async (question, books) => {
  const titles = books.map(b => b.title).join(', ');
  const prompt = 'أنت مساعد مكتبة. الكتب المتاحة: ' + titles + '. السؤال: ' + question;
  try {
    const res = await fetch(process.env.AI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.AI_KEY },
      body: JSON.stringify({ prompt })
    });
    const data = await res.json();
    return data.text;
  } catch (err) {
    return 'المساعد غير متاح الآن، جرب بعد قليل';
  }
};

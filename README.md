# سجل الحلقة (النسخة المستقلة)

صفحة واحدة `index.html` تحفظ بياناتها في Firebase Firestore، ولا تحتاج حسابا لمن يفتحها.

## التشغيل
1. أنشئ مشروعا في Firebase Console، ثم فعّل Cloud Firestore (Production mode).
2. من Project settings > Your apps أضف تطبيق Web، وانسخ قيم firebaseConfig إلى الثابت `FIREBASE` أعلى السكربت في `index.html`.
3. انسخ محتوى `firestore.rules` إلى تبويب Rules في Firestore واضغط Publish.
4. ارفع `index.html` على أي استضافة ثابتة (GitHub Pages أو Vercel أو Netlify).
5. رابط الشيخ: `https://<الاستضافة>/?k=<المفتاح السري>`

المفتاح السري سلسلة عشوائية لا تقل عن 20 حرفا، وهو بمثابة كلمة المرور: من يملك الرابط الكامل يستطيع القراءة والتعديل، فلا يُنشر علنا.

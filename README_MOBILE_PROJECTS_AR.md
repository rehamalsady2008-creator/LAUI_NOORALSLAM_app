# مشروع مصحف النور — ملفات Android وiOS

هذا المشروع مبني باستخدام React وVite وCapacitor. الحزمتان المنفصلتان تحتويان على مصدر التطبيق المشترك ومجلد المنصة المطلوبة فقط، مع استبعاد `node_modules` وملفات البناء المؤقتة. ملفا APK وIPA غير مرفقين؛ هذه ملفات المصدر الأصلية القابلة للفتح والبناء في أدوات المنصة.

## Android

1. فكّي ضغط `mushaf-alnoor-android-project.zip`.
2. ثبّتي Node.js وAndroid Studio وAndroid SDK المناسبين.
3. من مجلد المشروع الرئيسي شغّلي `npm install`، ثم `npm run build`، ثم `npx cap sync android`.
4. افتحي مجلد `android` في Android Studio، وانتظري Gradle Sync، ثم شغّلي التطبيق على محاكي أو جهاز Android.
5. لإنشاء نسخة نشر موقّعة، أعدّي مفتاح توقيعك الخاص من Android Studio/Gradle. لا يتضمن المشروع مفتاح توقيع.

## iPhone / iOS

1. فكّي ضغط `mushaf-alnoor-ios-project.zip` على جهاز Mac.
2. ثبّتي Xcode وNode.js وCocoaPods.
3. من مجلد المشروع الرئيسي شغّلي `npm install`، ثم `npm run build`، ثم `npx cap sync ios`.
4. افتحي `ios/App/App.xcworkspace` في Xcode (أو ملف المشروع الذي ينتجه مزامنة Capacitor)، واختاري Team للتوقيع ضمن إعدادات Signing & Capabilities.
5. شغّلي التطبيق على محاكي iPhone أو جهاز موصول. إصدار IPA للنشر يحتاج إعدادات توقيع/ملف تعريف توزيع من حساب Apple Developer.

لم تُجرَ عملية توقيع أو نشر إلى المتاجر ضمن هذه الحزم. يتطلب بناء iOS جهاز Mac مع Xcode؛ لا يمكن إنتاج IPA موقّع من بيئة Linux هذه.

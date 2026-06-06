export default async function handler(req, res) {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
    );

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ ok: false, error: 'Заавал POST хүсэлт илгээнэ үү.' });
    }

    try {
        const { text, action } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ ok: false, error: 'Бичвэр хоосон байна.' });
        }

        if (!action) {
            return res.status(400).json({ ok: false, error: 'Үйлдэл сонгоогүй байна.' });
        }

        // Determine prompt based on action
        let prompt = '';
        switch (action) {
            case 'fix':
                prompt = `Монгол хэлний зөв бичих дүрмийн толь бичгийг баримтлан засварла. Дараах монгол бичвэрийн найруулга болон зөв бичих дүрмийн алдааг засаж, цэвэр монгол хэлээр бич. Хэт их өөрчлөхгүйгээр, зөвхөн найруулгын алдаануудыг засна уу. Хариунд ЗӨВХӨН зассан цэвэр бичвэрийг ямар нэг тайлбар, оршил эсвэл нэмэлт үггүйгээр буцаана уу:\n\n${text}`;
                break;
            case 'summarize':
                prompt = `Дараах монгол бичвэрийн гол санааг тодорхой бөгөөд товч байдлаар монгол хэлээр товчлон бич. Чухал санаануудыг нь цэгцтэй үлдээж, бусад сунжирсан хэсгийг хас. Хариунд ЗӨВХӨН товчилсон бичвэрийг буцаана уу:\n\n${text}`;
                break;
            case 'translate-en':
                prompt = `Translate the following Mongolian text into natural, grammatically correct English. Keep the original tone and context. Return ONLY the English translation, with absolutely no introduction, explanation, formatting, or extra comments:\n\n${text}`;
                break;
            case 'translate-jp':
                prompt = `Translate the following Mongolian text into natural Japanese (using standard kanji/kana, polite form - desu/masu). Return ONLY the Japanese translation, with absolutely no introduction, explanation, or extra comments:\n\n${text}`;
                break;
            case 'translate-zh':
                prompt = `Translate the following Mongolian text into natural Simplified Chinese. Return ONLY the Chinese translation, with absolutely no introduction, explanation, or extra comments:\n\n${text}`;
                break;
            default:
                return res.status(400).json({ ok: false, error: 'Буруу үйлдэл сонгосон байна.' });
        }

        // Determine API Key: Use process environment key if set, else fallback to public key
        const apiKey = process.env.GEMINI_API_KEY || "AIzaSyBO28EKj7oCT75oDwOEOrVavqkULapV7_M";

        // Call Google Gemini API (using gemini-1.5-flash for speed and reliability)
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const apiResponse = await fetch(geminiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [
                            { text: prompt }
                        ]
                    }
                ]
            })
        });

        if (!apiResponse.ok) {
            const errBody = await apiResponse.text();
            throw new Error(`Gemini API returned error: ${apiResponse.status} - ${errBody}`);
        }

        const data = await apiResponse.json();
        const generatedResult = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

        return res.status(200).json({
            ok: true,
            result: generatedResult.trim()
        });

    } catch (error) {
        console.error('Serverless API Error:', error);
        return res.status(500).json({
            ok: false,
            error: 'AI-аар боловсруулах явцад алдаа гарлаа: ' + error.message
        });
    }
}

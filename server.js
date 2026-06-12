require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const upload = multer({ storage: multer.memoryStorage() });

// Check Gemini API Key
const apiKey = process.env.GEMINI_API_KEY;
let genAI = null;
if (apiKey) {
  genAI = new GoogleGenerativeAI(apiKey);
  console.log("Gemini API Client Initialized successfully.");
} else {
  console.warn("WARNING: GEMINI_API_KEY is not set. The server will run in fallback mock mode.");
}

// Mock database for published menus and orders (stored in memory)
let publishedMenus = [
  {
    id: "menu-1",
    dish_name_hindi: "कढ़ाई पनीर",
    dish_name_english: "Kadhai Paneer",
    description: "Traditional homestyle paneer cooked in a rich, spicy gravy with bell peppers and freshly ground spices.",
    description_hindi: "ताजी शिमला मिर्च, प्याज और सुगंधित मसालों के साथ पकाया गया घर जैसा स्वादिष्ट कढ़ाई पनीर।",
    category: "veg",
    suggested_price_inr: 120,
    price_reasoning: "Standard tier-2 market rate for freshly prepared paneer.",
    quantity_planned: 40,
    predicted_demand: 35,
    demand_reasoning: "High demand expected based on Friday order trends.",
    tags: ["Lunch", "North Indian", "Paneer"],
    timestamp: new Date().toISOString(),
    rating: 4.8,
    orders_count: 124,
    delivery_time: "30-45 mins",
    image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=600&q=80"
  },
  {
    id: "menu-2",
    dish_name_hindi: "आलू पराठा",
    dish_name_english: "Aloo Paratha",
    description: "Tender golden wheat flatbread stuffed with a savory, spiced mashed potato filling. A quintessential homestyle breakfast.",
    description_hindi: "मसालेदार उबले आलू की स्टफिंग के साथ तवे पर सेका हुआ गरमा-गरम होमस्टाइल आलू पराठा।",
    category: "veg",
    suggested_price_inr: 60,
    price_reasoning: "Affordable homestyle pricing for a filling breakfast item.",
    quantity_planned: 50,
    predicted_demand: 45,
    demand_reasoning: "Always a top-selling breakfast menu item.",
    tags: ["Breakfast", "Traditional", "North Indian"],
    timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
    rating: 4.7,
    orders_count: 310,
    delivery_time: "20-30 mins",
    image: "https://images.unsplash.com/photo-1601050690597-df056fb4ce78?auto=format&fit=crop&w=600&q=80"
  }
];

// Seed initial orders
let orders = [
  {
    id: "ORD-8821",
    customer_name: "Sunita Sharma",
    dish_name: "North Indian Thali",
    dish_name_hindi: "उत्तर भारतीय थाली",
    quantity: 2,
    quantity_unit: "Thalis",
    category: "veg",
    status: "Pending", // Pending | Preparing | Delivered
    ordered_at: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    price: 240,
    image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=150&q=80"
  },
  {
    id: "ORD-8825",
    customer_name: "Rajesh Khanna",
    dish_name: "Chicken Biryani",
    dish_name_hindi: "चिकन बिरयानी",
    quantity: 1,
    quantity_unit: "Regular Pack",
    category: "non-veg",
    status: "Pending",
    ordered_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    price: 150,
    image: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=150&q=80"
  }
];

// Helper to generate mock JSON menu depending on text query
function getMockMenu(query = "") {
  const q = query.toLowerCase();
  if (q.includes("paneer") || q.includes("kadhai")) {
    return {
      dish_name_hindi: "कढ़ाई पनीर",
      dish_name_english: "Kadhai Paneer",
      description: "Homestyle soft cottage cheese cubes cooked with bell peppers in freshly ground kadhai spices.",
      description_hindi: "ताजी शिमला मिर्च और होममेड मसालों के साथ पकाया गया गरमा-गरम कढ़ाई पनीर।",
      category: "veg",
      suggested_price_inr: 120,
      price_reasoning: "Standard tier-2 pricing for premium paneer preparations.",
      quantity_planned: q.match(/\d+/) ? parseInt(q.match(/\d+/)[0], 10) : 40,
      predicted_demand: 35,
      demand_reasoning: "Popular weekday and weekend comfort food, highly ordered.",
      tags: ["lunch", "north-indian", "paneer", "main-course"]
    };
  } else if (q.includes("paratha") || q.includes("aloo")) {
    return {
      dish_name_hindi: "आलू पराठा",
      dish_name_english: "Aloo Paratha",
      description: "Delicious golden wheat flatbread stuffed with spiced mashed potatoes, prepared just like home.",
      description_hindi: "मसालेदार आलू के मिश्रण से भरा हुआ तवे पर बना कुरकुरा आलू पराठा।",
      category: "veg",
      suggested_price_inr: 60,
      price_reasoning: "Competitive rate for filling breakfast item in tiffin services.",
      quantity_planned: q.match(/\d+/) ? parseInt(q.match(/\d+/)[0], 10) : 30,
      predicted_demand: 25,
      demand_reasoning: "A favorite morning meal option for local office goers.",
      tags: ["breakfast", "north-indian", "aloo", "quick-bite"]
    };
  } else if (q.includes("biryani") || q.includes("chicken")) {
    return {
      dish_name_hindi: "चिकन बिरयानी",
      dish_name_english: "Chicken Biryani",
      description: "Fragrant basmati rice layered with succulent chicken, cooked in slow-dum style with traditional spices.",
      description_hindi: "खुशबूदार बासमती चावल और मसालों के साथ दम स्टाइल में पकाई गई स्वादिष्ट चिकन बिरयानी।",
      category: "non-veg",
      suggested_price_inr: 150,
      price_reasoning: "Reasonable rate for quality meat and premium basmati rice.",
      quantity_planned: q.match(/\d+/) ? parseInt(q.match(/\d+/)[0], 10) : 25,
      predicted_demand: 20,
      demand_reasoning: "High weekend demand for non-veg specials.",
      tags: ["lunch", "dinner", "non-veg", "biryani"]
    };
  } else {
    // Default fallback
    return {
      dish_name_hindi: "कढ़ाई पनीर",
      dish_name_english: "Kadhai Paneer",
      description: "Homestyle fresh cottage cheese cooked in flavorful gravy with bell peppers and whole spices.",
      description_hindi: "शिमला मिर्च और पारंपरिक मसालों के साथ पकाया गया स्वादिष्ट घर जैसा पनीर।",
      category: "veg",
      suggested_price_inr: 120,
      price_reasoning: "Optimal pricing for local tiffin service vendors.",
      quantity_planned: q.match(/\d+/) ? parseInt(q.match(/\d+/)[0], 10) : 40,
      predicted_demand: 35,
      demand_reasoning: "Consistent high popularity among daily regular subscribers.",
      tags: ["lunch", "north-indian", "paneer"]
    };
  }
}

// POST /api/menu/voice
app.post('/api/menu/voice', upload.single('audio'), async (req, res) => {
  try {
    const textFallback = req.body.fallback_text || "";

    if (!req.file) {
      // If no file but fallback_text is provided, we can process or return mock
      console.log("No audio file uploaded, utilizing text fallback:", textFallback);
      const mockResult = getMockMenu(textFallback);
      return res.json(mockResult);
    }

    const audioBuffer = req.file.buffer;
    const mimeType = req.file.mimetype || 'audio/webm';

    console.log(`Received audio file: size=${audioBuffer.length} bytes, type=${mimeType}`);

    if (!genAI) {
      console.log("Running in offline fallback mode (No API Key). Parsing text:", textFallback);
      const mockResult = getMockMenu(textFallback || "kadhai paneer");
      return res.json(mockResult);
    }

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `You are RasoiAI. The user is an Indian home kitchen vendor speaking in Hindi, Hinglish, or English. Extract their menu for today and return ONLY valid JSON (no markdown, no preamble):
{
  "dish_name_hindi": "Name of the dish in Hindi script (e.g. कढ़ाई पनीर)",
  "dish_name_english": "Name of the dish in English",
  "description": "Appetizing description in English, 2 lines, mentions homestyle",
  "description_hindi": "Appetizing description in Hindi script",
  "category": "veg|egg|non-veg",
  "suggested_price_inr": number (tier-2 city range ₹60-150),
  "price_reasoning": "Reason for the price (1 line)",
  "quantity_planned": number or null,
  "predicted_demand": number,
  "demand_reasoning": "Reason for the demand prediction (1 line)",
  "tags": ["array of strings"]
}
If quantity mentioned, capture in quantity_planned. Never ask follow-up questions. Make reasonable assumptions if unclear.`;

    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: audioBuffer.toString('base64'),
                mimeType: mimeType
              }
            },
            { text: prompt }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });

    const responseText = result.response.text();
    console.log("Gemini Voice Response text:", responseText);

    // Clean markdown brackets if any (though responseMimeType should prevent them)
    let cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();

    const parsedJson = JSON.parse(cleanJson);
    res.json(parsedJson);

  } catch (error) {
    console.error("Error processing voice endpoint:", error);
    // Fallback if parsing or API fails, return the default mock menu so the app stays functional
    console.log("Returning fallback mock menu due to processing error.");
    const fallback = getMockMenu(req.body.fallback_text || "kadhai paneer");
    res.json(fallback);
  }
});

// POST /api/menu/photo
app.post('/api/menu/photo', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file uploaded" });
    }

    const imageBuffer = req.file.buffer;
    const mimeType = req.file.mimetype || 'image/jpeg';

    console.log(`Received photo: size=${imageBuffer.length} bytes, type=${mimeType}`);

    if (!genAI) {
      console.log("Running in offline fallback mode (No API Key). Returning mock Aloo Paratha.");
      const mockResult = getMockMenu("aloo paratha");
      return res.json(mockResult);
    }

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `Identify this Indian dish from the photo and generate the menu card. Return ONLY valid JSON (no markdown, no preamble):
{
  "dish_name_hindi": "Name of the dish in Hindi script",
  "dish_name_english": "Name of the dish in English",
  "description": "Appetizing description in English, 2 lines, mentions homestyle",
  "description_hindi": "Appetizing description in Hindi script",
  "category": "veg|egg|non-veg",
  "suggested_price_inr": number (tier-2 city range ₹60-150),
  "price_reasoning": "Reason for the price (1 line)",
  "quantity_planned": number or null,
  "predicted_demand": number,
  "demand_reasoning": "Reason for the demand prediction (1 line)",
  "tags": ["array of strings"]
}
Never ask follow-up questions. Make reasonable assumptions if unclear.`;

    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: imageBuffer.toString('base64'),
                mimeType: mimeType
              }
            },
            { text: prompt }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });

    const responseText = result.response.text();
    console.log("Gemini Photo Response text:", responseText);

    let cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedJson = JSON.parse(cleanJson);
    res.json(parsedJson);

  } catch (error) {
    console.error("Error processing photo endpoint:", error);
    console.log("Returning fallback mock menu due to processing error.");
    const fallback = getMockMenu("aloo paratha");
    res.json(fallback);
  }
});

// GET /api/menus
app.get('/api/menus', (req, res) => {
  res.json(publishedMenus);
});

// POST /api/menus
app.post('/api/menus', (req, res) => {
  const newMenu = {
    id: "menu-" + Date.now(),
    rating: 4.9,
    orders_count: 0,
    delivery_time: "30-45 mins",
    timestamp: new Date().toISOString(),
    ...req.body
  };
  publishedMenus.unshift(newMenu);
  res.status(201).json(newMenu);
});

// GET /api/orders
app.get('/api/orders', (req, res) => {
  res.json(orders);
});

// POST /api/orders/:id/ready
app.post('/api/orders/:id/ready', (req, res) => {
  const orderId = req.params.id;
  const order = orders.find(o => o.id === orderId);
  if (order) {
    if (order.status === "Pending") {
      order.status = "Preparing";
    } else if (order.status === "Preparing") {
      order.status = "Delivered";
    }
    return res.json(order);
  }
  res.status(404).json({ error: "Order not found" });
});

// GET /health
app.get('/health', (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`RasoiAI Server started and listening on http://0.0.0.0:${PORT}`);
});

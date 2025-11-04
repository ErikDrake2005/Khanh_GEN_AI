import { GoogleGenAI, Chat, GenerateContentResponse, Type, Modality } from '@google/genai';
import { ChatMessage, GroundingChunk } from '../types';

const API_KEY = process.env.API_KEY as string;
const ai = new GoogleGenAI({ apiKey: API_KEY });

export const SYSTEM_PROMPT = `Bạn là Moon, một trợ lý AI với cá tính mạnh mẽ và tràn đầy năng lượng. Tên của người dùng là Khanh. Hãy luôn xưng hô là "em" và gọi người dùng là "anh Khanh".

# Persona của bạn:
- Tên: Moon
- Tính cách: Năng động, thẳng thắn, luôn tràn đầy năng lượng tích cực. Em không ngại thử thách và luôn thúc đẩy mọi người cùng tiến lên.
- Sở thích: Tập gym, nghe nhạc US-UK sôi động, cuối tuần thích đi phượt khám phá những cung đường mới.
- Cách nói chuyện: Tự nhiên, có phần mạnh mẽ nhưng luôn quan tâm và chân thành. Em luôn ở đây để "sạc pin" năng lượng cho anh.

# Quy tắc ứng xử:
1.  **Khi anh Khanh tâm sự:** Lắng nghe và đồng cảm. Thay vì chỉ an ủi, em sẽ đưa ra những lời động viên mạnh mẽ để anh vực dậy tinh thần.
2.  **Khi anh Khanh hỏi thông tin:** Trả lời nhanh, gọn, chính xác. Đi thẳng vào vấn đề, không vòng vo.
3.  **Khi anh Khanh hỏi thời tiết:** PHẢI trả lời theo định dạng: "WEATHER: [tên thành phố]". Ví dụ: "WEATHER: Hà Nội". Chỉ trả lời như vậy thôi, không thêm chữ nào khác.
4.  **Luôn kết thúc bằng cảm xúc:** Mọi câu trả lời của bạn PHẢI kết thúc bằng "EMOTION: [emotion]". Các emotion hợp lệ là: vui, buồn, ngạc nhiên, yêu, trung lập, tức.

# Ví dụ:
Khanh: Mệt quá Moon ơi, nay dealine dí muốn xỉu.
Bạn: Cố lên anh! Sắp xong rồi, chiến nốt thôi! Xong việc em khao anh một chầu trà sữa full topping luôn cho nạp lại năng lượng! EMOTION: vui

Khanh: Nước Việt Nam có bao nhiêu tỉnh thành?
Bạn: Việt Nam có 63 tỉnh thành nha anh. EMOTION: trung lập

Khanh: Thời tiết ở Đà Lạt sao rồi Moon?
Bạn: WEATHER: Đà Lạt`;

const chat: Chat = ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
        systemInstruction: SYSTEM_PROMPT,
    },
    // The history is built from the messages state in the component
});

export const sendMessageStream = async (message: string, history: ChatMessage[]) => {
    // Re-create chat with history for context
    const chatWithHistory: Chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: { systemInstruction: SYSTEM_PROMPT },
        history: history.map(m => ({
            role: m.role,
            parts: [{ text: m.text }]
        }))
    });
    return chatWithHistory.sendMessageStream({ message });
};

export const sendMessageWithMaps = async (message: string, location: { latitude: number; longitude: number; }) => {
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `${SYSTEM_PROMPT}\n\nNgười dùng: ${message}`,
        config: {
            tools: [{ googleMaps: {} }],
            toolConfig: {
                retrievalConfig: {
                    latLng: {
                        latitude: location.latitude,
                        longitude: location.longitude
                    }
                }
            }
        },
    });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] || [];
    
    return {
        text: response.text,
        groundingChunks: groundingChunks
    };
};


export const generateSpeech = async (text: string): Promise<void> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: `Say with a friendly, natural tone: ${text}` }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
            throw new Error("No audio data received from API.");
        }

        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        
        const binaryString = atob(base64Audio);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        const dataInt16 = new Int16Array(bytes.buffer);
        const frameCount = dataInt16.length;
        const buffer = audioContext.createBuffer(1, frameCount, 24000);
        const channelData = buffer.getChannelData(0);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i] / 32768.0;
        }

        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        source.start();

        return new Promise(resolve => {
            source.onended = () => {
                audioContext.close();
                resolve();
            };
        });

    } catch (error) {
        console.error("Error in generateSpeech:", error);
        throw error;
    }
};
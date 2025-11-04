
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatMessage, GroundingChunk } from '../types';
import { sendMessageStream, sendMessageWithMaps, generateSpeech } from '../services/geminiService';
import Message from './Message';
import { Send, CornerDownLeft, MapPin } from 'lucide-react';
// FIX: Changed to a named import for useGeolocation.
import { useGeolocation } from '../hooks/useGeolocation';

const Chat: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const { location, error: geoError, requestLocation } = useGeolocation();

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        setMessages([{
            id: 'init',
            role: 'model',
            text: 'Xin chào! Mình là trợ lý AI thân thiện. Bạn cần mình giúp gì nào?',
            emotion: 'vui'
        }]);
    }, []);

    const handleSend = useCallback(async (currentInput: string) => {
        if (!currentInput.trim() || isLoading) return;

        const newUserMessage: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            text: currentInput,
        };

        setMessages(prev => [...prev, newUserMessage]);
        setInput('');
        setIsLoading(true);

        const newModelMessageId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, { id: newModelMessageId, role: 'model', text: '', emotion: 'default' }]);
        
        const locationKeywords = ["nhà hàng", "quán ăn", "ở đâu", "gần đây", "địa chỉ", "đường đi", "cửa hàng", "khách sạn", "cây xăng"];
        const isLocationQuery = locationKeywords.some(keyword => currentInput.toLowerCase().includes(keyword));

        try {
            if (isLocationQuery) {
                await requestLocation();
                if (location) {
                    const response = await sendMessageWithMaps(currentInput, location);
                    const { text, groundingChunks } = response;
                    const { cleanText, emotion } = parseResponse(text);

                    setMessages(prev => prev.map(msg => msg.id === newModelMessageId ? { ...msg, text: cleanText, emotion, groundingChunks } : msg));
                } else {
                     throw new Error(geoError || "Không thể lấy vị trí của bạn.");
                }
            } else {
                 const stream = await sendMessageStream(currentInput, messages.slice(0, -2));

                let fullText = '';
                for await (const chunk of stream) {
                    fullText += chunk.text;
                    setMessages(prev =>
                        prev.map(msg =>
                            msg.id === newModelMessageId ? { ...msg, text: fullText } : msg
                        )
                    );
                }

                const { cleanText, emotion } = parseResponse(fullText);
                setMessages(prev => prev.map(msg => msg.id === newModelMessageId ? { ...msg, text: cleanText, emotion } : msg));
            }
        } catch (error) {
            console.error("Error sending message:", error);
            const errorMessage = error instanceof Error ? error.message : "Đã có lỗi xảy ra. Vui lòng thử lại.";
            setMessages(prev => prev.map(msg => msg.id === newModelMessageId ? { ...msg, text: `Ôi, có lỗi rồi: ${errorMessage}`, emotion: 'buồn' } : msg));
        } finally {
            setIsLoading(false);
        }
    }, [isLoading, messages, requestLocation, location, geoError]);

    const parseResponse = (text: string) => {
        const emotionMatch = text.match(/EMOTION: \[(vui|buồn|ngạc nhiên|yêu|trung lập|tức)\]/);
        const emotion = emotionMatch ? emotionMatch[1] as ChatMessage['emotion'] : 'trung lập';
        const cleanText = text.replace(/EMOTION: \[[^\]]+\]/, '').trim();
        return { cleanText, emotion };
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend(input);
        }
    };
    
    return (
        <div className="flex flex-col h-full bg-gray-800/50 rounded-lg max-w-4xl mx-auto">
            <div className="flex-grow p-4 md:p-6 overflow-y-auto">
                <div className="flex flex-col space-y-4">
                    {messages.map((msg) => (
                        <Message key={msg.id} message={msg} onTextToSpeech={generateSpeech}/>
                    ))}
                    {isLoading && messages[messages.length-1].role === 'model' && (
                         <div className="self-start flex items-center space-x-2">
                            <div className="bg-gray-700 p-3 rounded-2xl rounded-bl-none">
                                <div className="flex items-center justify-center space-x-1">
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
            </div>
             {geoError && (
                 <div className="px-4 pb-2 text-sm text-red-400 flex items-center gap-2">
                    <MapPin size={16}/><span>Lỗi vị trí: {geoError}</span>
                 </div>
             )}
            <div className="p-4 md:p-6 bg-gray-900/50 border-t border-gray-700">
                <div className="relative">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Nhắn tin cho AI..."
                        className="w-full bg-gray-700 text-gray-200 placeholder-gray-400 rounded-lg p-4 pr-20 resize-none focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        rows={1}
                        disabled={isLoading}
                    />
                    <button
                        onClick={() => handleSend(input)}
                        disabled={isLoading || !input.trim()}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-blue-600 text-white disabled:bg-gray-600 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                    >
                       {isLoading ? (
                           <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                       ) : (
                           <Send size={20} />
                       )}
                    </button>
                </div>
                <p className="text-xs text-gray-500 mt-2 text-center">
                    Nhấn <kbd className="font-sans px-1.5 py-0.5 border border-gray-600 rounded-md">Enter</kbd> để gửi, <kbd className="font-sans px-1.5 py-0.5 border border-gray-600 rounded-md">Shift + Enter</kbd> để xuống dòng.
                </p>
            </div>
        </div>
    );
};

export default Chat;

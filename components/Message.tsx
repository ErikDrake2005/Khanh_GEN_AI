
import React, { useState } from 'react';
import { ChatMessage } from '../types';
import { Bot, User, Volume2, MapPin, ExternalLink } from 'lucide-react';

interface MessageProps {
    message: ChatMessage;
    onTextToSpeech: (text: string) => Promise<void>;
}

const Message: React.FC<MessageProps> = ({ message, onTextToSpeech }) => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const isModel = message.role === 'model';

    const handleSpeak = async () => {
        if (isSpeaking) return;
        setIsSpeaking(true);
        try {
            await onTextToSpeech(message.text);
        } catch (error) {
            console.error("TTS Error:", error);
        } finally {
            setIsSpeaking(false);
        }
    };
    
    // FIX: Quoted keys with special characters or spaces to make them valid.
    const emotionClasses: Record<string, string> = {
        'vui': 'border-green-500',
        'buồn': 'border-blue-400',
        'ngạc nhiên': 'border-yellow-400',
        'yêu': 'border-pink-500',
        'tức': 'border-red-500',
        'trung lập': 'border-gray-600',
        'default': 'border-transparent'
    };

    const modelBubbleClasses = `bg-gray-700 rounded-2xl rounded-bl-none border-l-4 ${emotionClasses[message.emotion || 'default']}`;
    const userBubbleClasses = 'bg-blue-600 text-white rounded-2xl rounded-br-none';

    return (
        <div className={`flex items-start gap-3 ${isModel ? 'self-start' : 'self-end'}`}>
            {isModel && <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center"><Bot size={20}/></div>}
            <div className={`flex flex-col ${isModel ? 'items-start' : 'items-end'}`}>
                 <div className={`p-3 max-w-md md:max-w-lg ${isModel ? modelBubbleClasses : userBubbleClasses}`}>
                    <p className="whitespace-pre-wrap">{message.text}</p>
                 </div>
                 {message.groundingChunks && message.groundingChunks.length > 0 && (
                     <div className="mt-2 p-3 bg-gray-700/50 rounded-lg border border-gray-600 w-full max-w-md">
                         <div className="flex items-center gap-2 text-sm font-semibold text-gray-300 mb-2">
                            <MapPin size={16}/>
                            <span>Thông tin từ Google Maps</span>
                         </div>
                         <ul className="space-y-1">
                             {message.groundingChunks.map((chunk, index) => (
                                 chunk.maps && (
                                     <li key={index}>
                                         <a href={chunk.maps.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-blue-400 hover:text-blue-300 hover:underline text-sm">
                                             <span>{chunk.maps.title}</span>
                                             <ExternalLink size={14}/>
                                         </a>
                                     </li>
                                 )
                             ))}
                         </ul>
                     </div>
                 )}
                 {isModel && message.text && (
                     <button 
                        onClick={handleSpeak} 
                        disabled={isSpeaking}
                        className="mt-2 p-1.5 rounded-full text-gray-400 hover:bg-gray-700 hover:text-white transition-colors disabled:opacity-50"
                     >
                         {isSpeaking ? (
                            <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                         ) : (
                            <Volume2 size={18} />
                         )}
                     </button>
                 )}
            </div>
            {!isModel && <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center"><User size={20}/></div>}
        </div>
    );
};

export default Message;

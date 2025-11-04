
import React, { useState } from 'react';
import Chat from './components/Chat';
import VoiceChat from './components/VoiceChat';
import Header from './components/Header';

type ActiveTab = 'chat' | 'voice';

const App: React.FC = () => {
    const [activeTab, setActiveTab] = useState<ActiveTab>('chat');

    return (
        <div className="flex flex-col h-screen bg-gray-900 text-gray-100 font-sans">
            <Header activeTab={activeTab} setActiveTab={setActiveTab} />
            <main className="flex-grow overflow-hidden">
                {activeTab === 'chat' && <Chat />}
                {activeTab === 'voice' && <VoiceChat />}
            </main>
        </div>
    );
};

export default App;

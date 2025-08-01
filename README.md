# 🎭 Voice Transformer Call App

A real-time voice-changing phone call application built with **React**, **TypeScript**, **Twilio**, and **AI voice transformation**. Make phone calls and transform your voice in real-time using advanced AI technology with automatic development setup.

## ⚠️ Legal Disclaimer

**IMPORTANT**: This application is for educational and legitimate use cases only.

- **Voice Transformation**: Ensure you have consent when recording or transforming voices in phone calls.
- **Privacy & Consent**: Always inform call participants when voice transformation is being used.
- **Usage Responsibility**: Users are solely responsible for ensuring their use of this application complies with all applicable laws and regulations.
- **Professional Use**: This technology should be used responsibly for legitimate purposes such as voice accessibility, content creation, or educational demonstrations.

## 🚀 Features

- 📞 **Make phone calls** using Twilio Voice API
- 🎤 **Real-time voice transformation** using ElevenLabs AI (streaming speech-to-speech)
- 🔊 **Bidirectional audio flow** - hear incoming audio and transform outgoing voice
- 🎛️ **Customizable voice settings** (stability, clarity, different AI voices)
- 📊 **Real-time connection monitoring** and call status
- 📝 **Activity logging** and call history
- 🌐 **Modern React UI** with TypeScript for intuitive control
- ⚡ **Built with TypeScript** for type safety and better development experience
- 🔧 **Environment-based configuration** using .env files
- 🚀 **Vite build system** for fast development and optimized production builds
- 🔌 **Real-time WebSocket communication** for audio streaming
- 🎯 **Automatic ngrok detection** - zero-config webhook setup for development
- 🔄 **Concurrent development setup** - one command starts everything

## 🛠️ Prerequisites

Before you begin, you'll need:

1. **Node.js** (v18 or higher) with npm
2. **React & TypeScript** knowledge (basic understanding recommended)
3. **Twilio Account** with Voice API access
4. **ElevenLabs Account** for AI voice transformation
5. **ngrok Account** (free) - automatic setup included in project

## 📦 Installation

1. **Clone or download this repository**

   ```bash
   git clone <repository-url>
   cd scammer-call
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure your environment**

   Create a `.env` file in the project root with your API keys:

   ```bash
   # Twilio Configuration (Required)
   TWILIO_ACCOUNT_SID=your_twilio_account_sid
   TWILIO_AUTH_TOKEN=your_twilio_auth_token
   TWILIO_PHONE_NUMBER=+1234567890

   # ElevenLabs Configuration (Required)
   ELEVENLABS_API_KEY=your_elevenlabs_api_key

   # Optional Configuration
   DEFAULT_VOICE_ID=EXAVITQu4vr4xnSDxMaL
   PORT=3000

   # Note: NGROK_URL is auto-detected - no manual setup needed!
   ```

4. **Authenticate with ngrok** (one-time setup)

   ```bash
   # Sign up for free at ngrok.com and get your auth token
   npx ngrok config add-authtoken <your-ngrok-auth-token>
   ```

## 🔑 API Keys Setup

### Twilio Setup

1. Sign up at [Twilio Console](https://console.twilio.com/)
2. Get your Account SID and Auth Token from the dashboard
3. Purchase a phone number with Voice capabilities
4. **Webhook configuration** - automatically handled by the app! 🎉

### ElevenLabs Setup

1. Sign up at [ElevenLabs](https://elevenlabs.io/)
2. Get your API key from the profile section
3. Note: Free tier has limitations on usage and voice cloning

### ngrok Setup (Automated) ✨

The app automatically handles ngrok setup for development:

1. **Create account**: Sign up for free at [ngrok.com](https://ngrok.com/)
2. **One-time auth**: Run `npx ngrok config add-authtoken <your-token>`
3. **That's it!** The app auto-detects and uses ngrok URLs

> **Pro tip**: The app automatically updates Twilio webhook URLs using the detected ngrok tunnel!

## 🚀 Running the Application

### **One-Command Development Setup** 🎯

```bash
npm run dev
```

This **automatically starts**:

- ✅ Backend server (port 3000)
- ✅ React frontend (port 5173)
- ✅ ngrok tunnel (auto-detected)
- ✅ Webhook URL configuration

### **Manual Development** (if needed)

```bash
# Backend server (Terminal 1)
npm run dev:server

# React frontend (Terminal 2)
npm run dev:client

# ngrok tunnel (Terminal 3)
npm run dev:ngrok
```

### **Production**

```bash
npm start
```

### **Access the Application**

- **Development**: `http://localhost:5173` (React dev server)
- **Production**: `http://localhost:3000` (Express server)
- **ngrok URL**: Automatically displayed in terminal logs

### **Webhook Configuration** ✨

**No manual setup required!** The app automatically:

- Detects ngrok tunnel URL
- Updates webhook endpoints in real-time
- Displays the webhook URL in logs

## 🎯 Usage

### Making a Call

1. **Enter phone number** you want to call
2. **Select AI voice** from the dropdown menu
3. **Adjust voice settings** (stability, clarity)
4. **Click "Make Call"** to initiate the call

### Live Call Experience

1. **Incoming audio**: Hear the other person speaking in real-time
2. **Microphone capture**: Click "Start Recording" to capture your voice
3. **AI transformation**: Your voice is transformed using ElevenLabs AI
4. **Real-time streaming**: Transformed voice is sent to the call instantly

### Voice Settings

- **Voice Selection**: Choose from pre-configured ElevenLabs voices
- **Stability**: Controls voice consistency (0.0 - 1.0)
- **Clarity**: Controls voice clarity and similarity (0.0 - 1.0)
- **Volume Controls**: Adjust input and output levels

## 🏗️ Architecture

```text
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Web Browser   │    │  TypeScript App │    │  Twilio Voice   │
│  (React + TS)   │    │   (Node.js)     │    │      API        │
├─────────────────┤    ├─────────────────┤    ├─────────────────┤
│ • Live Call UI  │◄──►│ • Express Server│◄──►│ • Call Handling │
│ • Audio Capture │    │ • Socket.io     │    │ • Media Streams │
│ • Audio Playback│    │ • Auto ngrok    │    │ • WebSockets    │
│ • Microphone    │    │ • Type Safety   │    │ • TwiML/Voice   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │                       ▲
                                ▼                       │
                       ┌─────────────────┐    ┌─────────────────┐
                       │  ElevenLabs API │    │  ngrok Tunnel   │
                       │   (Streaming)   │    │  (Auto-detect)  │
                       │                 │    │                 │
                       │ • Speech-to-    │    │ • Dynamic URL   │
                       │   Speech AI     │    │ • Webhook Proxy │
                       │ • Real-time     │    │ • Zero Config   │
                       │ • Voice Cloning │    │ • Dev Setup     │
                       └─────────────────┘    └─────────────────┘
```

### File Structure

```text
scammer-call/
├── src/                    # Backend TypeScript source files
│   ├── config/            # Environment configuration & auto-detection
│   ├── services/          # ElevenLabs streaming & voice services
│   ├── types/             # Backend TypeScript type definitions
│   └── server.ts          # Main server + auto ngrok detection
├── frontend/              # React TypeScript frontend
│   ├── src/               # React source files
│   │   ├── components/    # LiveCallAudio, CallControls, etc.
│   │   ├── hooks/         # useLiveCall, useSocket custom hooks
│   │   ├── services/      # Socket.io client communication
│   │   ├── types/         # Frontend TypeScript types
│   │   ├── App.tsx        # Main React app component
│   │   └── main.tsx       # React entry point
│   ├── index.html         # React HTML template
│   └── vite.config.ts     # Vite + Socket.io proxy config
├── dist/                  # Compiled files (auto-generated)
├── .env                   # Environment variables (create manually)
├── tsconfig.json          # Backend TypeScript configuration
└── package.json           # Dependencies, scripts & ngrok automation
```

## 🔧 Configuration Options

### Environment Variables

The application uses environment variables from the `.env` file:

```bash
# Twilio Configuration (Required)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# ElevenLabs Configuration (Required)
ELEVENLABS_API_KEY=your_api_key

# Optional Configuration
DEFAULT_VOICE_ID=EXAVITQu4vr4xnSDxMaL  # Sarah voice
PORT=3000

# Automatic Configuration (No setup needed!)
# NGROK_URL - Auto-detected from running ngrok tunnel
# VITE_API_URL - Auto-configured by Vite proxy
```

### TypeScript Configuration

The `tsconfig.json` file includes strict type checking and modern JavaScript features:

- Strict null checks and type safety
- ES2020 target with Node.js module resolution
- Source maps for debugging
- Declaration files for better IDE support

### Voice Configuration

Available voice models from ElevenLabs:

- **Rachel** (default): Natural, versatile voice
- **Domi**: Confident, strong voice
- **Bella**: Warm, friendly voice
- **Antoni**: Professional, clear voice
- **Josh**: Casual, conversational voice

## 🐛 Troubleshooting

### Common Issues

1. **"ngrok authentication failed"**

   - Sign up at [ngrok.com](https://ngrok.com/) and get your auth token
   - Run: `npx ngrok config add-authtoken <your-token>`
   - Restart the development server

2. **"Twilio webhook errors"**

   - Check that ngrok is running (should auto-start with `npm run dev`)
   - Verify webhook URL in console logs: `🎵 Twilio webhook URL: https://...`
   - Ensure Twilio account has sufficient credits

3. **"Voice transformation not working"**

   - Verify ElevenLabs API key is correct in `.env`
   - Check API quota and usage limits
   - Try a different voice ID from the dropdown

4. **"Audio not recording"**

   - Allow microphone permissions in browser
   - Use Chrome/Firefox for best compatibility
   - Ensure HTTPS via ngrok (auto-configured)

5. **"Port 3000 already in use"**
   - Kill existing processes: `pkill -f "node.*3000"`
   - Or change PORT in `.env` file

## 📋 API Endpoints

- `GET /` - Web interface (serves React app in production)
- `POST /make-call` - Initiate phone call with auto-detected webhook URL
- `POST /voice-response` - Twilio webhook for call handling (auto-configured)
- `GET /voices` - Get available ElevenLabs AI voices
- `POST /update-voice-settings` - Update voice transformation settings
- `GET /health` - Health check + ngrok status
- `WebSocket /media-stream` - Twilio Media Stream handler (auto-configured)
- `Socket.io /socket.io/` - Real-time frontend communication

## 🚦 Rate Limits & Costs

### Twilio Costs

- Voice calls: ~$0.013/minute (US domestic)
- Phone number: ~$1/month
- Varies by region and call type

### ElevenLabs Costs

- Free tier: 10,000 characters/month
- Paid plans: Starting at $5/month
- Real-time processing may consume quota quickly

## 🔒 Security Considerations

1. **API Keys**: Never commit API keys to version control
2. **HTTPS**: Always use HTTPS in production
3. **Input Validation**: Validate all phone numbers and user inputs
4. **Rate Limiting**: Implement rate limiting for API endpoints
5. **Logging**: Avoid logging sensitive information

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## ✨ Automated Development Features

This project includes several automation features for seamless development:

### 🎯 **Zero-Config Development Setup**

- **One command**: `npm run dev` starts everything
- **Auto ngrok**: Automatic tunnel creation and URL detection
- **Auto webhooks**: Dynamic Twilio webhook configuration
- **Hot reload**: Both frontend and backend with live updates

### 🔄 **Intelligent URL Management**

- **Dynamic detection**: Queries ngrok API (`localhost:4040`) for active tunnels
- **Real-time updates**: Webhook URLs automatically update on server restart
- **Fallback support**: Uses `.env` values if auto-detection fails
- **Cross-platform**: Works on macOS, Windows, Linux

### 🚀 **Developer Experience**

- **TypeScript everywhere**: Full type safety across frontend and backend
- **Socket.io integration**: Real-time bidirectional audio streaming
- **Error handling**: Graceful fallbacks and comprehensive error messages
- **Live logs**: Real-time ngrok URL and webhook status in terminal

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## ⚠️ Disclaimer

This software is provided "as is" without warranty. Users are responsible for:

- Compliance with local laws and regulations
- Proper use of voice transformation technology
- Respecting privacy and consent in communications
- Following Twilio and ElevenLabs terms of service

Use responsibly and ethically.

## 📞 Support

For issues and questions:

1. Check the troubleshooting section
2. Review Twilio and ElevenLabs documentation
3. Create an issue in the repository

---

## Happy voice transforming! 🎭

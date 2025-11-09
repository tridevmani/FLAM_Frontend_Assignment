# Collaborative Drawing Canvas

A real-time collaborative drawing application that allows multiple users to draw simultaneously on the same canvas. Built with vanilla JavaScript, HTML5 Canvas, and Socket.io.

## Features

- 🎨 Real-time drawing synchronization
- 👥 Multiple users can draw simultaneously
- 🖌️ Brush and eraser tools
- 🎨 Color picker and brush size adjustment
- 🔄 Undo/Redo functionality
- 👀 See other users' cursors in real-time
- 📱 Mobile touch support
- 🎯 User indicators with unique colors

## Prerequisites

- Node.js (v14 or later)
- npm (comes with Node.js)

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd collaborative-canvas
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Running the Application

1. Start the server:
   ```bash
   npm start
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

3. Open the same URL in multiple browser windows or on different devices to see real-time collaboration in action!

## How to Use

1. **Drawing Tools**:
   - Select the brush tool to draw
   - Use the eraser to remove parts of your drawing
   - Choose a color using the color picker
   - Adjust the brush size using the slider

2. **Collaboration**:
   - Each user gets a unique color
   - See other users' cursors in real-time
   - Watch as others draw on the canvas

3. **Undo/Redo**:
   - Click the undo button to undo your last action
   - Click redo to redo an action you've undone

## Technical Details

- **Frontend**: Vanilla JavaScript with HTML5 Canvas
- **Backend**: Node.js with Express
- **Real-time Communication**: Socket.io
- **Responsive Design**: Works on desktop and mobile devices

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed information about the application's architecture and design decisions.

## Known Limitations

- No persistent storage (drawings are lost on server restart)
- Limited to a single room/board
- No authentication system

## Future Improvements

- Add room system for multiple drawing boards
- Implement persistent storage
- Add more drawing tools (shapes, text, etc.)
- Add user authentication
- Implement drawing export functionality

## License

This project is open source and available under the [MIT License](LICENSE).

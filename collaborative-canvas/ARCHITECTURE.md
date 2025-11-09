# Collaborative Canvas - Architecture

## System Overview

The Collaborative Canvas is a real-time drawing application that enables multiple users to draw simultaneously on a shared canvas. The application consists of a Node.js backend with Socket.io for real-time communication and a vanilla JavaScript frontend with HTML5 Canvas for rendering.

## Data Flow

```mermaid
graph TD
    A[Client 1] -->|Draw Event| B[Server]
    C[Client 2] -->|Draw Event| B
    D[Client 3] -->|Draw Event| B
    B -->|Broadcast| A
    B -->|Broadcast| C
    B -->|Broadcast| D
```

1. **User Interaction**:
   - User draws on the canvas
   - Mouse/touch events are captured and processed
   - Local canvas is updated immediately for responsiveness

2. **Event Emission**:
   - Drawing data is sent to the server via WebSocket
   - Events include: mouse position, tool type, color, and brush size

3. **Server Processing**:
   - Server receives the drawing event
   - Validates the data
   - Broadcasts the event to all connected clients (except the sender)
   - Maintains the drawing history

4. **Client Update**:
   - Receives drawing events from the server
   - Updates the local canvas to reflect changes
   - Updates user cursors and online status

## WebSocket Protocol

The application uses Socket.io for real-time communication. Here are the main events:

### Client to Server Events
- **draw**: Send drawing data to the server
  ```javascript
  {
    tool: 'brush' | 'eraser',
    color: string,  // Hex color code
    size: number,   // Brush/eraser size
    points: Array<{x: number, y: number}>,  // Drawing points
    userId: string  // Sender's user ID
  }
  ```
- **cursorMove**: Send cursor position updates
  ```javascript
  {
    x: number,  // X coordinate
    y: number   // Y coordinate
  }
  ```

### Server to Client Events
- **init**: Sent when a client first connects
  ```javascript
  {
    users: Array<{
      id: string,     // User ID
      color: string   // User color
    }>,
    history: Array<DrawEvent>,  // Drawing history
    userId: string,   // Current user's ID
    userColor: string // Current user's color
  }
  ```
- **draw**: Broadcast drawing data to all clients
  ```javascript
  {
    ...DrawEvent,    // Same as client draw event
    userId: string   // Sender's user ID
  }
  ```
- **userConnected**: Notify clients when a new user joins
  ```javascript
  {
    id: string,     // New user's ID
    color: string   // New user's color
  }
  ```
- **userDisconnected**: Notify clients when a user leaves
  ```javascript
  string  // User ID of the disconnected user
  ```
- **userCursorMove**: Update cursor position for a user
  ```javascript
  {
    userId: string,  // User ID
    position: {      // Cursor position
      x: number,     // X coordinate
      y: number      // Y coordinate
    }
  }
  ```

## Canvas Implementation

The drawing canvas is implemented using the HTML5 Canvas API with the following optimizations:

1. **Immediate Local Updates**:
   - Drawing appears immediately on the local canvas
   - No waiting for server response for better UX

2. **Path Optimization**:
   - Mouse/touch events are smoothed using quadratic curves
   - Points are simplified to reduce data transfer

3. **Redraw Strategy**:
   - The canvas is redrawn from history on resize
   - Only the affected area is redrawn during normal operation

## State Management

### Client-Side State
- **Drawing State**:
  - Current tool (brush/eraser)
  - Current color and brush size
  - Drawing history stack
  - Current history index (for undo/redo)

- **User State**:
  - Current user ID and color
  - Map of connected users and their cursors

### Server-Side State
- **Users**:
  ```javascript
  Map<userId, {
    id: string,
    color: string,
    position?: { x: number, y: number }
  }>
  ```

- **Drawing History**:
  ```javascript
  Array<{
    tool: string,
    color: string,
    size: number,
    points: Array<{x: number, y: number}>,
    userId: string,
    timestamp: number
  }>
  ```

## Undo/Redo Implementation

The undo/redo functionality is implemented using a command pattern:

1. **History Management**:
   - Each drawing action is stored in an array
   - A pointer keeps track of the current position in the history
   - Undo moves the pointer back, redo moves it forward

2. **Conflict Resolution**:
   - When a user undoes an action, it only affects their local view
   - Other users' actions can still modify the canvas
   - The history is linear and shared, but each client maintains their own position

## Performance Considerations

1. **Network Optimization**:
   - Drawing events are batched when possible
   - Only necessary data is sent over the network
   - Cursor updates are throttled to reduce load

2. **Rendering Optimization**:
   - Canvas operations are batched
   - Only the affected area is redrawn when possible
   - Cursor positions are updated using CSS transforms for better performance

3. **Memory Management**:
   - Old cursor elements are cleaned up when users disconnect
   - The drawing history is capped to prevent memory issues

## Security Considerations

1. **Input Validation**:
   - All incoming WebSocket messages are validated
   - Drawing coordinates are checked against canvas bounds

2. **Rate Limiting**:
   - Implemented on the server to prevent abuse
   - Limits the frequency of drawing events from a single client

3. **Data Sanitization**:
   - All user-generated content is escaped before rendering
   - No sensitive data is stored or transmitted

## Scalability

The current implementation is designed for small to medium-sized groups. For larger scale, consider:

1. **Room System**:
   - Split users into separate drawing rooms/boards
   - Each room maintains its own state and history

2. **Server Clustering**:
   - Use Redis or similar for shared state between server instances
   - Implement load balancing for WebSocket connections

3. **Data Persistence**:
   - Store drawing history in a database
   - Implement pagination for large drawings

## Known Limitations

1. **No Offline Support**:
   - Requires an active connection to the server
   - No local storage of drawings

2. **Limited Conflict Resolution**:
   - No operational transformation (OT) or CRDT implementation
   - Complex conflicts may result in inconsistencies

3. **Performance with Many Users**:
   - May experience slowdowns with many simultaneous users
   - Limited testing with very large drawings

## Future Improvements

1. **Advanced Drawing Tools**:
   - Add shapes, text, and image support
   - Implement layers for better organization

2. **Enhanced Collaboration**:
   - Add chat functionality
   - Implement user roles and permissions
   - Add the ability to follow other users' cursors

3. **Improved Performance**:
   - Implement WebGL rendering
   - Add compression for drawing data
   - Optimize network protocol

4. **Additional Features**:
   - Export/import drawings
   - Version history
   - Templates and stencils
   - Presentation mode

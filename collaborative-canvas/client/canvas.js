class DrawingApp {
    constructor() {
        this.canvas = document.getElementById('drawingCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.socket = io();
        
        // Drawing state
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.startX = 0;
        this.startY = 0;
        
        // Tools and styles
        this.currentTool = 'brush';
        this.currentColor = '#000000';
        this.fillColor = '#ffffff';
        this.brushSize = 2;
        this.isFilled = false;
        
        // User and collaboration
        this.userId = null;
        this.userColor = null;
        this.users = new Map();
        
        // History and undo/redo
        this.drawingHistory = [];
        this.historyIndex = -1;
        
        // Text input
        this.textInput = null;
        this.isTextInputActive = false;
        
        this.initializeCanvas();
        this.setupEventListeners();
        this.setupSocketListeners();
    }

    initializeCanvas() {
        // Set canvas size to window size with some padding
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Set default styles
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.strokeStyle = this.currentColor;
        this.ctx.fillStyle = this.fillColor;
        this.ctx.lineWidth = this.brushSize;
        
        // Create text input element (hidden by default)
        this.textInput = document.createElement('input');
        this.textInput.type = 'text';
        this.textInput.style.position = 'absolute';
        this.textInput.style.border = '1px solid #3498db';
        this.textInput.style.padding = '5px';
        this.textInput.style.fontFamily = 'Arial';
        this.textInput.style.fontSize = '16px';
        this.textInput.style.display = 'none';
        this.textInput.style.zIndex = '100';
        document.body.appendChild(this.textInput);
        
        // Handle text input completion
        this.textInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.addTextToCanvas(this.textInput.value, this.startX, this.startY);
                this.textInput.style.display = 'none';
                this.textInput.value = '';
                this.isTextInputActive = false;
            } else if (e.key === 'Escape') {
                this.textInput.style.display = 'none';
                this.textInput.value = '';
                this.isTextInputActive = false;
            }
        });
    }

    resizeCanvas() {
        const container = document.querySelector('.canvas-container');
        this.canvas.width = container.clientWidth - 4; // Account for border
        this.canvas.height = container.clientHeight - 4; // Account for border
        this.redrawCanvas();
    }

    setupEventListeners() {
        // Canvas event listeners
        this.canvas.addEventListener('mousedown', this.startDrawing.bind(this));
        this.canvas.addEventListener('mousemove', this.draw.bind(this));
        this.canvas.addEventListener('mouseup', this.stopDrawing.bind(this));
        this.canvas.addEventListener('mouseout', this.stopDrawing.bind(this));
        
        // Prevent context menu on right-click
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        // Touch support
        this.canvas.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
        this.canvas.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
        this.canvas.addEventListener('touchend', this.handleTouchEnd.bind(this));
        
        // Toolbar event listeners
        document.getElementById('select').addEventListener('click', () => this.setTool('select'));
        document.getElementById('brush').addEventListener('click', () => this.setTool('brush'));
        document.getElementById('eraser').addEventListener('click', () => this.setTool('eraser'));
        document.getElementById('line').addEventListener('click', () => this.setTool('line'));
        document.getElementById('rectangle').addEventListener('click', () => this.setTool('rectangle'));
        document.getElementById('circle').addEventListener('click', () => this.setTool('circle'));
        document.getElementById('triangle').addEventListener('click', () => this.setTool('triangle'));
        document.getElementById('text').addEventListener('click', () => this.setTool('text'));
        
        // Color and size controls
        document.getElementById('colorPicker').addEventListener('input', (e) => this.setColor(e.target.value));
        document.getElementById('fillColorPicker').addEventListener('input', (e) => this.setFillColor(e.target.value));
        document.getElementById('brushSize').addEventListener('input', (e) => this.setBrushSize(e.target.value));
        
        // Action buttons
        document.getElementById('clear').addEventListener('click', () => this.clearCanvas());
        document.getElementById('save').addEventListener('click', () => this.saveCanvas());
        document.getElementById('undo').addEventListener('click', () => this.undo());
        document.getElementById('redo').addEventListener('click', () => this.redo());
        
        // Update brush size display
        const brushSizeValue = document.getElementById('brushSizeValue');
        document.getElementById('brushSize').addEventListener('input', (e) => {
            brushSizeValue.textContent = `${e.target.value}px`;
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Undo: Ctrl+Z or Cmd+Z
            if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
                e.preventDefault();
                this.undo();
            }
            // Redo: Ctrl+Shift+Z or Cmd+Shift+Z
            else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Z') {
                e.preventDefault();
                this.redo();
            }
            // Delete key for selected items
            else if (e.key === 'Delete' && this.selectedObject) {
                this.deleteSelected();
            }
        });
    }

    setupSocketListeners() {
        this.socket.on('init', (data) => {
            this.userId = data.userId;
            this.userColor = data.userColor;
            this.users = new Map(data.users.map(user => [user.id, user]));
            this.drawingHistory = data.history || [];
            this.historyIndex = this.drawingHistory.length - 1;
            this.updateUsersList();
            this.redrawCanvas();
        });

        this.socket.on('userConnected', (user) => {
            this.users.set(user.id, user);
            this.updateUsersList();
        });

        this.socket.on('userDisconnected', (userId) => {
            this.users.delete(userId);
            this.removeUserCursor(userId);
            this.updateUsersList();
        });

        this.socket.on('draw', (data) => {
            this.drawRemote(data);
            
            // Add to history if it's a new action from another user
            if (data.userId !== this.userId) {
                this.drawingHistory = this.drawingHistory.slice(0, this.historyIndex + 1);
                this.drawingHistory.push(data);
                this.historyIndex++;
            }
        });

        this.socket.on('userCursorMove', (data) => {
            this.updateUserCursor(data.userId, data.position);
        });
    }

    startDrawing(e) {
        if (this.isTextInputActive) return;
        
        const pos = this.getMousePos(e);
        this.startX = pos.x;
        this.startY = pos.y;
        this.lastX = pos.x;
        this.lastY = pos.y;
        
        // Handle text tool separately
        if (this.currentTool === 'text') {
            this.textInput.style.left = `${this.startX + this.canvas.offsetLeft}px`;
            this.textInput.style.top = `${this.startY + this.canvas.offsetTop}px`;
            this.textInput.style.fontSize = `${this.brushSize * 2}px`;
            this.textInput.style.color = this.currentColor;
            this.textInput.style.display = 'block';
            this.textInput.focus();
            this.isTextInputActive = true;
            return;
        }
        
        this.isDrawing = true;
        
        // Start a new path
        this.ctx.beginPath();
        this.ctx.moveTo(this.lastX, this.lastY);
        
        // Create a new drawing action
        this.currentAction = {
            tool: this.currentTool,
            color: this.currentTool === 'eraser' ? '#FFFFFF' : this.currentColor,
            fillColor: this.fillColor,
            size: this.brushSize,
            isFilled: this.isFilled,
            points: [{ x: this.lastX, y: this.lastY }],
            userId: this.userId,
            startX: this.startX,
            startY: this.startY
        };
    }

    draw(e) {
        if (!this.isDrawing || this.currentTool === 'select') return;
        e.preventDefault();
        
        const pos = this.getMousePos(e);
        const x = pos.x;
        const y = pos.y;
        
        // Update last positions
        this.lastX = x;
        this.lastY = y;
        
        // For freehand drawing (brush/eraser)
        if (this.currentTool === 'brush' || this.currentTool === 'eraser') {
            this.ctx.strokeStyle = this.currentTool === 'eraser' ? '#FFFFFF' : this.currentColor;
            this.ctx.lineWidth = this.brushSize;
            this.ctx.lineTo(x, y);
            this.ctx.stroke();
            
            // Add point to current action
            if (this.currentAction) {
                this.currentAction.points.push({ x, y });
            }
        } 
        // For shapes, we'll redraw them on mouse move for preview
        else if (this.currentTool !== 'text') {
            // Redraw the canvas up to the current state
            this.redrawCanvas();
            
            // Draw the current shape preview
            this.drawShapePreview(x, y);
        }
        
        // Update cursor position
        this.socket.emit('cursorMove', { x, y });
    }

    stopDrawing() {
        if (!this.isDrawing || this.currentTool === 'select') return;
        this.isDrawing = false;
        
        // For shapes, finalize the shape
        if (this.currentAction && 
            (this.currentTool === 'line' || 
             this.currentTool === 'rectangle' || 
             this.currentTool === 'circle' || 
             this.currentTool === 'triangle')) {
            
            // Update the end position
            this.currentAction.endX = this.lastX;
            this.currentAction.endY = this.lastY;
            
            // Add to history and send to server
            this.drawingHistory = this.drawingHistory.slice(0, this.historyIndex + 1);
            this.drawingHistory.push({...this.currentAction});
            this.historyIndex = this.drawingHistory.length - 1;
            
            this.socket.emit('draw', this.currentAction);
        }
        // For brush/eraser
        else if (this.currentAction && this.currentAction.points.length > 1) {
            // Send the completed drawing action to the server
            this.socket.emit('draw', this.currentAction);
            
            // Add to local history
            this.drawingHistory = this.drawingHistory.slice(0, this.historyIndex + 1);
            this.drawingHistory.push({...this.currentAction});
            this.historyIndex = this.drawingHistory.length - 1;
        }
        
        this.currentAction = null;
        this.redrawCanvas();
    }

    drawRemote(action) {
        const { tool, color, fillColor, size, points, userId, isFilled, startX, startY, endX, endY, text } = action;
        const user = this.users.get(userId);
        const drawColor = tool === 'eraser' ? '#FFFFFF' : (color || (user ? user.color : '#000000'));
        
        this.ctx.save();
        this.ctx.strokeStyle = drawColor;
        this.ctx.fillStyle = fillColor || '#ffffff';
        this.ctx.lineWidth = size || 2;
        
        switch (tool) {
            case 'brush':
            case 'eraser':
                this.ctx.beginPath();
                this.ctx.moveTo(points[0].x, points[0].y);
                
                for (let i = 1; i < points.length; i++) {
                    this.ctx.lineTo(points[i].x, points[i].y);
                }
                this.ctx.stroke();
                break;
                
            case 'line':
                this.ctx.beginPath();
                this.ctx.moveTo(startX, startY);
                this.ctx.lineTo(endX, endY);
                this.ctx.stroke();
                break;
                
            case 'rectangle':
                this.ctx.beginPath();
                const rectX = Math.min(startX, endX);
                const rectY = Math.min(startY, endY);
                const rectWidth = Math.abs(endX - startX);
                const rectHeight = Math.abs(endY - startY);
                
                this.ctx.rect(rectX, rectY, rectWidth, rectHeight);
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
                
            case 'circle':
                this.ctx.beginPath();
                const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
                this.ctx.arc(startX, startY, radius, 0, Math.PI * 2);
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
                
            case 'triangle':
                this.ctx.beginPath();
                this.ctx.moveTo(startX, endY);
                this.ctx.lineTo((startX + endX) / 2, startY);
                this.ctx.lineTo(endX, endY);
                this.ctx.closePath();
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
                
            case 'text':
                if (text) {
                    this.ctx.font = `${size * 2}px Arial`;
                    this.ctx.fillStyle = drawColor;
                    this.ctx.fillText(text, startX, startY);
                }
                break;
        }
        
        this.ctx.restore();
    }

    redrawCanvas() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Redraw all actions from history
        for (let i = 0; i <= this.historyIndex; i++) {
            const action = this.drawingHistory[i];
            if (action) {
                this.drawRemote(action);
            }
        }
    }

    setTool(tool) {
        this.currentTool = tool;
        document.querySelectorAll('.tool').forEach(btn => {
            btn.classList.remove('active');
        });
        
        const toolElement = document.getElementById(tool);
        if (toolElement) {
            toolElement.classList.add('active');
        }
        
        // Update cursor style
        switch (tool) {
            case 'brush':
            case 'eraser':
                this.canvas.style.cursor = 'crosshair';
                break;
            case 'select':
                this.canvas.style.cursor = 'default';
                break;
            case 'text':
                this.canvas.style.cursor = 'text';
                break;
            default:
                this.canvas.style.cursor = 'crosshair';
        }
    }

    setColor(color) {
        this.currentColor = color;
        this.ctx.strokeStyle = color;
    }
    
    setFillColor(color) {
        this.fillColor = color;
        this.ctx.fillStyle = color;
    }

    setBrushSize(size) {
        this.brushSize = parseInt(size);
        this.ctx.lineWidth = this.brushSize;
    }
    
    toggleFill() {
        this.isFilled = !this.isFilled;
        const fillBtn = document.getElementById('toggleFill');
        if (fillBtn) {
            fillBtn.classList.toggle('active', this.isFilled);
        }
    }
    
    drawShapePreview(x, y) {
        if (!this.currentAction) return;
        
        const { tool, color, fillColor, size, startX, startY, isFilled } = this.currentAction;
        
        this.ctx.save();
        this.ctx.strokeStyle = color;
        this.ctx.fillStyle = isFilled ? (fillColor || '#ffffff') : 'transparent';
        this.ctx.lineWidth = size || 2;
        this.ctx.setLineDash([5, 5]); // Dashed line for preview
        
        switch (tool) {
            case 'line':
                this.ctx.beginPath();
                this.ctx.moveTo(startX, startY);
                this.ctx.lineTo(x, y);
                this.ctx.stroke();
                break;
                
            case 'rectangle':
                const rectX = Math.min(startX, x);
                const rectY = Math.min(startY, y);
                const rectWidth = Math.abs(x - startX);
                const rectHeight = Math.abs(y - startY);
                
                this.ctx.beginPath();
                this.ctx.rect(rectX, rectY, rectWidth, rectHeight);
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
                
            case 'circle':
                const radius = Math.sqrt(Math.pow(x - startX, 2) + Math.pow(y - startY, 2));
                this.ctx.beginPath();
                this.ctx.arc(startX, startY, radius, 0, Math.PI * 2);
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
                
            case 'triangle':
                this.ctx.beginPath();
                this.ctx.moveTo(startX, y);
                this.ctx.lineTo((startX + x) / 2, startY);
                this.ctx.lineTo(x, y);
                this.ctx.closePath();
                if (isFilled) this.ctx.fill();
                this.ctx.stroke();
                break;
        }
        
        this.ctx.restore();
    }
    
    addTextToCanvas(text, x, y) {
        if (!text.trim()) return;
        
        const textAction = {
            tool: 'text',
            text: text,
            color: this.currentColor,
            size: this.brushSize,
            startX: x,
            startY: y,
            userId: this.userId,
            timestamp: Date.now()
        };
        
        // Add to history
        this.drawingHistory = this.drawingHistory.slice(0, this.historyIndex + 1);
        this.drawingHistory.push(textAction);
        this.historyIndex = this.drawingHistory.length - 1;
        
        // Send to server
        this.socket.emit('draw', textAction);
        
        // Redraw to show the new text
        this.redrawCanvas();
    }
    
    saveCanvas() {
        // Create a temporary link
        const link = document.createElement('a');
        link.download = 'drawing-' + new Date().toISOString().slice(0, 10) + '.png';
        
        // Convert canvas to data URL and set as href
        link.href = this.canvas.toDataURL('image/png');
        
        // Trigger download
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
    
    deleteSelected() {
        if (this.selectedObject) {
            // Remove the selected object from history
            const index = this.drawingHistory.findIndex(item => item === this.selectedObject);
            if (index !== -1) {
                this.drawingHistory.splice(index, 1);
                this.historyIndex = this.drawingHistory.length - 1;
                this.redrawCanvas();
                // TODO: Emit delete event to server
            }
            this.selectedObject = null;
        }
    }

    clearCanvas() {
        if (confirm('Are you sure you want to clear the canvas?')) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            // Add clear action to history
            const clearAction = {
                type: 'clear',
                userId: this.userId,
                timestamp: Date.now()
            };
            this.socket.emit('draw', clearAction);
            this.drawingHistory = [];
            this.historyIndex = -1;
        }
    }

    undo() {
        if (this.historyIndex >= 0) {
            this.historyIndex--;
            this.redrawCanvas();
        }
    }

    redo() {
        if (this.historyIndex < this.drawingHistory.length - 1) {
            this.historyIndex++;
            this.redrawCanvas();
        }
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (e.clientX || e.touches[0].clientX) - rect.left,
            y: (e.clientY || e.touches[0].clientY) - rect.top
        };
    }

    // Touch event handlers
    handleTouchStart(e) {
        e.preventDefault();
        this.startDrawing(e.touches[0]);
    }

    handleTouchMove(e) {
        e.preventDefault();
        this.draw(e.touches[0]);
    }

    handleTouchEnd() {
        this.stopDrawing();
    }

    // User management
    updateUsersList() {
        const usersList = document.getElementById('usersList');
        const userCount = document.getElementById('userCount');
        
        usersList.innerHTML = '';
        userCount.textContent = this.users.size;
        
        this.users.forEach((user, userId) => {
            const li = document.createElement('li');
            const colorBox = document.createElement('span');
            colorBox.className = 'user-color';
            colorBox.style.backgroundColor = user.color;
            
            const userName = document.createTextNode(`User ${userId.slice(0, 4)}`);
            if (userId === this.userId) {
                const youSpan = document.createElement('span');
                youSpan.textContent = ' (You)';
                youSpan.style.color = '#666';
                li.appendChild(colorBox);
                li.appendChild(userName);
                li.appendChild(youSpan);
            } else {
                li.appendChild(colorBox);
                li.appendChild(userName);
            }
            
            usersList.appendChild(li);
        });
    }

    updateUserCursor(userId, position) {
        if (userId === this.userId) return;
        
        let cursor = document.querySelector(`.user-cursor[data-user-id="${userId}"]`);
        const user = this.users.get(userId);
        
        if (!cursor && user) {
            cursor = document.createElement('div');
            cursor.className = 'user-cursor';
            cursor.dataset.userId = userId;
            cursor.style.borderColor = user.color;
            cursor.style.backgroundColor = user.color;
            document.body.appendChild(cursor);
        }
        
        if (cursor && position) {
            cursor.style.left = `${position.x}px`;
            cursor.style.top = `${position.y}px`;
        }
    }

    removeUserCursor(userId) {
        const cursor = document.querySelector(`.user-cursor[data-user-id="${userId}"]`);
        if (cursor) {
            cursor.remove();
        }
    }
}

// Initialize the application when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new DrawingApp();
});

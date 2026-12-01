import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Без StrictMode: двойной монтаж удвоил бы WebGL-контекст движка
ReactDOM.createRoot(document.getElementById('root')).render(<App />)

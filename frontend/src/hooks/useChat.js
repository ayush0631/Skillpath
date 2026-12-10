import { useCallback, useEffect, useState, useRef } from 'react'
import api from '../utils/axios'
import { useAuth } from '../context/AuthContext'

const greeting = [{ role: 'assistant', content: "Hi! I'm SkillPath AI 🤖 Ask me anything about your learning journey, concepts, or projects!" }]

const useChat = () => {
  const { user } = useAuth()
  const key = `skillpath:chat:${user._id}`
  const [messages, setMessages] = useState([])
  const [sessionId, setSessionId] = useState('')
  const [sessions, setSessions] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const view = useRef(null)
  const sending = useRef(false)

  const restore = useCallback((choice) => {
    const version = Symbol()
    view.current = version
    return api.get('/chat/history').then(async ({ data }) => {
      if (view.current !== version) return
      const known = data.sessions.some(s => s.sessionId === choice)
      const pendingChoice = choice && sessionStorage.getItem(`${key}:${choice}`)
      const id = choice === '' || known || pendingChoice ? choice : (data.sessions[0]?.sessionId ?? '')
      const list = pendingChoice && !known
        ? [{ sessionId: id, title: 'Pending conversation' }, ...data.sessions]
        : data.sessions
      setSessions(list)
      setSessionId(id)
      sessionStorage.setItem(key, id)
      if (!id) {
        setMessages(greeting)
        return
      }

      const pendingKey = `${key}:${id}`
      while (view.current === version) {
        const pending = JSON.parse(sessionStorage.getItem(pendingKey))
        let saved = []
        try {
          const { data } = await api.get(`/chat/history/${id}`)
          saved = data.session.messages
        } catch (err) {
          if (!pending || err.response?.status !== 404) throw err
        }
        if (view.current !== version) return
        if (!pending || saved.length >= pending.expected) {
          sessionStorage.removeItem(pendingKey)
          setMessages(saved)
          const title = saved.find(m => m.role === 'user')?.content.slice(0, 64)
          if (title) {
            setSessions(prev => prev.map(s => s.sessionId === id ? { ...s, title } : s))
          }
          return
        }
        if (Date.now() >= pending.expires) {
          sessionStorage.removeItem(pendingKey)
          throw new Error('Reply unconfirmed')
        }
        setMessages([...(saved.length ? saved : greeting), pending.question])
        setIsTyping(true)
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }).catch(() => {
      if (view.current === version) setError('Could not confirm the saved conversation. Reload chat to try again.')
    }).finally(() => {
      if (view.current === version) {
        setBusy(false)
        setIsTyping(false)
      }
    })
  }, [key])

  useEffect(() => {
    restore(sessionStorage.getItem(key))
    return () => { view.current = null }
  }, [key, restore])

  const openChat = (choice = sessionStorage.getItem(key)) => {
    if (choice !== null) sessionStorage.setItem(key, choice)
    sending.current = false
    setBusy(true)
    setIsTyping(false)
    setError('')
    setMessages([])
    restore(choice)
  }

  const sendMessage = async (content) => {
    if (busy || error || sending.current) return
    sending.current = true
    const version = view.current
    const id = sessionId || crypto.randomUUID()
    const pendingKey = `${key}:${id}`
    const question = { role: 'user', content }
    sessionStorage.setItem(key, id)
    sessionStorage.setItem(pendingKey, JSON.stringify({
      question, expected: messages.length + 2, expires: Date.now() + 120000
    }))
    setSessionId(id)
    setSessions(prev => {
      const title = prev.find(s => s.sessionId === id)?.title || content.slice(0, 64)
      return [{ sessionId: id, updatedAt: new Date(), title }, ...prev.filter(s => s.sessionId !== id)]
    })
    setMessages(prev => [...prev, question])
    setIsTyping(true)
    setBusy(true)
    try {
      const target = sessionId ? { sessionId } : { newSessionId: id }
      const { data } = await api.post('/chat', { message: content, ...target })
      sessionStorage.removeItem(pendingKey)
      if (view.current === version) setMessages(prev => [...prev, { role: 'assistant', content: data.reply }])
    } catch {
      if (view.current === version) setError('Your reply could not be confirmed. Reload chat to check its history.')
      sessionStorage.removeItem(pendingKey)
    } finally {
      if (view.current === version) {
        sending.current = false
        setIsTyping(false)
        setBusy(false)
      }
    }
  }

  return { messages, sessionId, sessions, busy, error, isTyping, sendMessage, openChat }
}

export default useChat

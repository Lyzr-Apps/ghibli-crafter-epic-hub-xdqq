'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { HiOutlineSparkles, HiOutlinePhoto, HiOutlineClock, HiOutlineTrash } from 'react-icons/hi2'
import { RiDownloadLine, RiEditLine, RiMenuFoldLine, RiMenuUnfoldLine, RiAddLine, RiImageLine } from 'react-icons/ri'
import { IoSparklesSharp } from 'react-icons/io5'

// ============================================================
// Constants
// ============================================================
const PROMPT_ENHANCER_ID = '699c6ae43d224b809ac17d5f'
const IMAGE_GENERATOR_ID = '699c6ae43aff77bf1a4ebd60'
const MAX_CHARS = 500
const HISTORY_KEY = 'ghibli-prompt-studio-history'

// ============================================================
// Types
// ============================================================
interface HistoryItem {
  id: string
  originalPrompt: string
  enhancedPrompt: string
  mood: string
  keyElements: string
  imageUrl: string | null
  imageDescription: string
  styleNotes: string
  timestamp: number
}

interface EnhancedData {
  originalPrompt: string
  enhancedPrompt: string
  mood: string
  keyElements: string
}

interface ImageResult {
  imageUrl: string
  description: string
  styleNotes: string
}

// ============================================================
// Sample Data
// ============================================================
const SAMPLE_HISTORY: HistoryItem[] = [
  {
    id: 'sample-1',
    originalPrompt: 'A cat sitting on a windowsill',
    enhancedPrompt: 'A fluffy calico cat perched delicately on a sun-dappled wooden windowsill, soft watercolor light filtering through sheer curtains, lush green garden visible outside with wildflowers swaying gently, hand-painted textures with warm amber and sage tones, reminiscent of Whisper of the Heart atmosphere, dust motes floating in golden afternoon light',
    mood: 'Warm, peaceful, nostalgic',
    keyElements: 'Watercolor lighting, wooden textures, garden backdrop, dust motes, warm palette',
    imageUrl: null,
    imageDescription: 'A serene scene of a calico cat basking in afternoon warmth',
    styleNotes: 'Soft cel-shading with watercolor wash backgrounds',
    timestamp: Date.now() - 3600000,
  },
  {
    id: 'sample-2',
    originalPrompt: 'Flying over the ocean',
    enhancedPrompt: 'A young adventurer soaring above an endless cerulean ocean on a hand-crafted wooden glider, billowing cumulus clouds painted in soft peach and lavender hues, sunlight refracting through sea spray below, Miyazaki-inspired sense of wonder and freedom, wind-swept hair and flowing scarf trailing behind, distant green islands on the horizon',
    mood: 'Adventurous, free, wondrous',
    keyElements: 'Wooden glider, cumulus clouds, ocean expanse, wind motion, island silhouettes',
    imageUrl: null,
    imageDescription: 'An aerial adventure over a painted ocean landscape',
    styleNotes: 'Dynamic composition with Laputa-inspired cloud formations',
    timestamp: Date.now() - 7200000,
  },
  {
    id: 'sample-3',
    originalPrompt: 'A cozy bakery',
    enhancedPrompt: 'A charming hillside bakery with a hand-painted wooden sign swaying in a gentle breeze, warm golden light spilling from large windows onto cobblestone steps, freshly baked bread and pastries visible on rustic shelves inside, trailing ivy and potted flowers framing the entrance, a small black cat curled by the doorstep, inspired by the warmth of Kiki\'s Delivery Service',
    mood: 'Cozy, inviting, whimsical',
    keyElements: 'Wooden sign, cobblestones, warm interior glow, ivy, black cat, pastries',
    imageUrl: null,
    imageDescription: 'A welcoming Ghibli-style bakery nestled on a hillside',
    styleNotes: 'Rich detail in food items, European village architecture with Japanese sensibility',
    timestamp: Date.now() - 10800000,
  },
]

// ============================================================
// Markdown renderer
// ============================================================
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ============================================================
// ErrorBoundary
// ============================================================
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// Helper: timestamp formatting
// ============================================================
function formatTimestamp(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHrs = Math.floor(diffMin / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  const diffDays = Math.floor(diffHrs / 24)
  if (diffDays < 7) return `${diffDays}d ago`
  return d.toLocaleDateString()
}

// ============================================================
// Sidebar History Card
// ============================================================
function HistoryCard({
  item,
  isActive,
  onClick,
  onDelete,
}: {
  item: HistoryItem
  isActive: boolean
  onClick: () => void
  onDelete: (e: React.MouseEvent) => void
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-lg transition-all duration-200 group border ${isActive ? 'bg-primary/10 border-primary/30 shadow-sm' : 'bg-card/50 border-transparent hover:bg-card hover:border-border hover:shadow-sm'}`}
    >
      <div className="flex items-start gap-2.5">
        {item.imageUrl ? (
          <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0 bg-muted">
            <img
              src={item.imageUrl}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="w-10 h-10 rounded-md flex-shrink-0 bg-muted/60 flex items-center justify-center">
            <RiImageLine className="w-4 h-4 text-muted-foreground" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground truncate leading-tight">
            {item.originalPrompt}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
            <HiOutlineClock className="w-3 h-3" />
            {formatTimestamp(item.timestamp)}
          </p>
        </div>
        <button
          onClick={onDelete}
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex-shrink-0"
          aria-label="Delete"
        >
          <HiOutlineTrash className="w-3.5 h-3.5" />
        </button>
      </div>
    </button>
  )
}

// ============================================================
// Shimmer Loader for Prompt Enhancement
// ============================================================
function PromptShimmer() {
  return (
    <div className="space-y-4">
      <Card className="border-border bg-card/50">
        <CardContent className="p-5 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </CardContent>
      </Card>
      <Card className="border-primary/20 bg-card">
        <CardContent className="p-5 space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <div className="flex gap-2 mt-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// Shimmer Loader for Image Generation
// ============================================================
function ImageShimmer() {
  return (
    <div className="space-y-4">
      <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-muted">
        <Skeleton className="w-full h-full" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm text-muted-foreground font-medium">Painting your vision...</p>
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  )
}

// ============================================================
// Agent Status Panel
// ============================================================
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    {
      id: PROMPT_ENHANCER_ID,
      name: 'Prompt Enhancer',
      purpose: 'Transforms simple prompts into vivid Ghibli-style descriptions',
    },
    {
      id: IMAGE_GENERATOR_ID,
      name: 'Image Generator',
      purpose: 'Creates Studio Ghibli style artwork from enhanced prompts',
    },
  ]

  return (
    <Card className="bg-card/60 border-border">
      <CardContent className="p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Agents
        </p>
        <div className="space-y-2">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className={`flex items-center gap-2.5 p-2 rounded-lg transition-colors ${activeAgentId === agent.id ? 'bg-primary/10' : ''}`}
            >
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// Main Page
// ============================================================
export default function Page() {
  // State
  const [prompt, setPrompt] = useState('')
  const [enhancedData, setEnhancedData] = useState<EnhancedData | null>(null)
  const [editablePrompt, setEditablePrompt] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [imageResult, setImageResult] = useState<ImageResult | null>(null)
  const [isEnhancing, setIsEnhancing] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const imageRef = useRef<HTMLDivElement>(null)
  const enhancedRef = useRef<HTMLDivElement>(null)

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save history to localStorage
  const saveHistory = useCallback((items: HistoryItem[]) => {
    setHistory(items)
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(items))
    } catch {
      // ignore storage errors
    }
  }, [])

  // Displayed history (sample vs real)
  const displayedHistory = showSampleData && history.length === 0 ? SAMPLE_HISTORY : history

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [prompt])

  // Reset everything for new generation
  const handleReset = () => {
    setPrompt('')
    setEnhancedData(null)
    setEditablePrompt('')
    setIsEditing(false)
    setImageResult(null)
    setError(null)
    setActiveAgentId(null)
    setActiveHistoryId(null)
  }

  // Enhance prompt
  const handleEnhance = async () => {
    if (!prompt.trim()) return
    setError(null)
    setIsEnhancing(true)
    setEnhancedData(null)
    setImageResult(null)
    setActiveAgentId(PROMPT_ENHANCER_ID)

    try {
      const result = await callAIAgent(prompt.trim(), PROMPT_ENHANCER_ID)

      if (result.success) {
        const data = result?.response?.result
        const enhanced: EnhancedData = {
          originalPrompt: data?.original_prompt ?? prompt.trim(),
          enhancedPrompt: data?.enhanced_prompt ?? '',
          mood: data?.mood ?? '',
          keyElements: data?.key_elements ?? '',
        }
        setEnhancedData(enhanced)
        setEditablePrompt(enhanced.enhancedPrompt)
        setIsEditing(false)

        // Scroll to enhanced section
        setTimeout(() => {
          enhancedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to enhance prompt. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setIsEnhancing(false)
      setActiveAgentId(null)
    }
  }

  // Generate image
  const handleGenerate = async () => {
    const promptToUse = editablePrompt || enhancedData?.enhancedPrompt
    if (!promptToUse) return
    setError(null)
    setIsGenerating(true)
    setImageResult(null)
    setActiveAgentId(IMAGE_GENERATOR_ID)

    try {
      const result = await callAIAgent(promptToUse, IMAGE_GENERATOR_ID)

      if (result.success) {
        const data = result?.response?.result
        const files = Array.isArray(result?.module_outputs?.artifact_files)
          ? result.module_outputs!.artifact_files
          : []
        const imageUrl = files?.[0]?.file_url ?? ''

        const imgResult: ImageResult = {
          imageUrl,
          description: data?.image_description ?? '',
          styleNotes: data?.style_notes ?? '',
        }
        setImageResult(imgResult)

        // Save to history
        const newItem: HistoryItem = {
          id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          originalPrompt: enhancedData?.originalPrompt ?? prompt.trim(),
          enhancedPrompt: promptToUse,
          mood: enhancedData?.mood ?? '',
          keyElements: enhancedData?.keyElements ?? '',
          imageUrl: imageUrl || null,
          imageDescription: imgResult.description,
          styleNotes: imgResult.styleNotes,
          timestamp: Date.now(),
        }
        saveHistory([newItem, ...history])
        setActiveHistoryId(newItem.id)

        // Scroll to image
        setTimeout(() => {
          imageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to generate image. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setIsGenerating(false)
      setActiveAgentId(null)
    }
  }

  // Load from history
  const handleLoadHistory = (item: HistoryItem) => {
    setPrompt(item.originalPrompt)
    setEnhancedData({
      originalPrompt: item.originalPrompt,
      enhancedPrompt: item.enhancedPrompt,
      mood: item.mood,
      keyElements: item.keyElements,
    })
    setEditablePrompt(item.enhancedPrompt)
    setIsEditing(false)
    if (item.imageUrl) {
      setImageResult({
        imageUrl: item.imageUrl,
        description: item.imageDescription,
        styleNotes: item.styleNotes,
      })
    } else {
      setImageResult(null)
    }
    setError(null)
    setActiveHistoryId(item.id)
  }

  // Delete from history
  const handleDeleteHistory = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    const updated = history.filter((h) => h.id !== id)
    saveHistory(updated)
    if (activeHistoryId === id) {
      setActiveHistoryId(null)
    }
  }

  // Download image
  const handleDownload = async () => {
    if (!imageResult?.imageUrl) return
    try {
      const response = await fetch(imageResult.imageUrl)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ghibli-art-${Date.now()}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      // Fallback: open in new tab
      window.open(imageResult.imageUrl, '_blank')
    }
  }

  // Key elements as array
  const keyElementsList = enhancedData?.keyElements
    ? enhancedData.keyElements.split(',').map((s) => s.trim()).filter(Boolean)
    : []

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        <div className="flex h-screen overflow-hidden">
          {/* ============================== */}
          {/* Sidebar */}
          {/* ============================== */}
          <aside
            className={`flex-shrink-0 bg-card/40 border-r border-border transition-all duration-300 ease-in-out flex flex-col ${sidebarOpen ? 'w-72' : 'w-0 overflow-hidden'}`}
          >
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground tracking-tight">History</h2>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                aria-label="Close sidebar"
              >
                <RiMenuFoldLine className="w-4 h-4" />
              </button>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-3 space-y-1.5">
                {displayedHistory.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                      <HiOutlineClock className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Your creations will appear here.
                    </p>
                  </div>
                ) : (
                  displayedHistory.map((item) => (
                    <HistoryCard
                      key={item.id}
                      item={item}
                      isActive={activeHistoryId === item.id}
                      onClick={() => handleLoadHistory(item)}
                      onDelete={(e) => handleDeleteHistory(e, item.id)}
                    />
                  ))
                )}
              </div>
            </ScrollArea>

            {/* Agent status at sidebar bottom */}
            <div className="p-3 border-t border-border">
              <AgentStatusPanel activeAgentId={activeAgentId} />
            </div>
          </aside>

          {/* ============================== */}
          {/* Main content */}
          {/* ============================== */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 border-b border-border bg-card/30 backdrop-blur-sm">
              <div className="max-w-4xl mx-auto w-full px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {!sidebarOpen && (
                    <button
                      onClick={() => setSidebarOpen(true)}
                      className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground mr-1"
                      aria-label="Open sidebar"
                    >
                      <RiMenuUnfoldLine className="w-4 h-4" />
                    </button>
                  )}
                  <div className="flex items-center gap-2">
                    <IoSparklesSharp className="w-6 h-6 text-primary" />
                    <div>
                      <h1 className="text-lg font-bold text-foreground font-serif tracking-tight leading-none">
                        Ghibli Prompt Studio
                      </h1>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Transform simple ideas into Ghibli masterpieces
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {/* Sample Data Toggle */}
                  <div className="flex items-center gap-2">
                    <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">
                      Sample Data
                    </Label>
                    <Switch
                      id="sample-toggle"
                      checked={showSampleData}
                      onCheckedChange={setShowSampleData}
                    />
                  </div>
                  {/* New Generation */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                    className="gap-1.5 text-xs"
                  >
                    <RiAddLine className="w-3.5 h-3.5" />
                    New Generation
                  </Button>
                </div>
              </div>
            </header>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto w-full px-6 py-8 space-y-8">
                {/* ============================== */}
                {/* Prompt Input */}
                {/* ============================== */}
                <section>
                  <Card className="bg-card border-border shadow-md">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <HiOutlineSparkles className="w-5 h-5 text-primary" />
                        <h2 className="text-base font-semibold text-foreground font-serif">
                          Describe Your Vision
                        </h2>
                      </div>
                      <div className="relative">
                        <textarea
                          ref={textareaRef}
                          value={prompt}
                          onChange={(e) => {
                            if (e.target.value.length <= MAX_CHARS) {
                              setPrompt(e.target.value)
                            }
                          }}
                          placeholder="Describe anything -- even a single word..."
                          className="w-full min-h-[100px] max-h-[200px] p-4 rounded-lg border border-input bg-background text-foreground text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground/60 transition-all"
                          disabled={isEnhancing || isGenerating}
                        />
                        <div className="flex items-center justify-between mt-2">
                          <p className={`text-[11px] ${prompt.length >= MAX_CHARS ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {prompt.length}/{MAX_CHARS}
                          </p>
                          <Button
                            onClick={handleEnhance}
                            disabled={!prompt.trim() || isEnhancing || isGenerating}
                            className="gap-2"
                            size="default"
                          >
                            {isEnhancing ? (
                              <>
                                <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
                                Enhancing...
                              </>
                            ) : (
                              <>
                                <HiOutlineSparkles className="w-4 h-4" />
                                Enhance Prompt
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Sample data hint */}
                      {showSampleData && !prompt && !enhancedData && (
                        <div className="mt-4 p-3 rounded-lg bg-primary/5 border border-primary/10">
                          <p className="text-xs text-muted-foreground">
                            Try one of these: <span className="font-medium text-foreground">"A cat sleeping on a mossy roof"</span>, <span className="font-medium text-foreground">"Girl running through sunflower field"</span>, or <span className="font-medium text-foreground">"Floating castle in clouds"</span>
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </section>

                {/* ============================== */}
                {/* Error Display */}
                {/* ============================== */}
                {error && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-destructive text-xs font-bold">!</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-destructive font-medium">Error</p>
                      <p className="text-xs text-destructive/80 mt-1">{error}</p>
                    </div>
                    <button
                      onClick={() => setError(null)}
                      className="text-destructive/50 hover:text-destructive text-xs flex-shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* ============================== */}
                {/* Enhancement Loading */}
                {/* ============================== */}
                {isEnhancing && (
                  <section>
                    <PromptShimmer />
                  </section>
                )}

                {/* ============================== */}
                {/* Prompt Comparison */}
                {/* ============================== */}
                {enhancedData && !isEnhancing && (
                  <section ref={enhancedRef} className="space-y-4">
                    {/* Original prompt card */}
                    <Card className="bg-muted/30 border-border/60">
                      <CardContent className="p-5">
                        <p className="text-[11px] uppercase font-semibold text-muted-foreground tracking-wider mb-2">
                          Original Prompt
                        </p>
                        <p className="text-sm text-foreground/80 leading-relaxed">
                          {enhancedData.originalPrompt}
                        </p>
                      </CardContent>
                    </Card>

                    {/* Enhanced prompt card */}
                    <Card className="border-primary/20 shadow-lg shadow-primary/5 bg-card">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-[11px] uppercase font-semibold text-primary tracking-wider flex items-center gap-1.5">
                            <IoSparklesSharp className="w-3 h-3" />
                            Enhanced Prompt
                          </p>
                          <button
                            onClick={() => {
                              setIsEditing(!isEditing)
                              if (!isEditing) {
                                setEditablePrompt(enhancedData.enhancedPrompt)
                              }
                            }}
                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors p-1 rounded"
                          >
                            <RiEditLine className="w-3.5 h-3.5" />
                            {isEditing ? 'Done' : 'Edit'}
                          </button>
                        </div>

                        {isEditing ? (
                          <Textarea
                            value={editablePrompt}
                            onChange={(e) => setEditablePrompt(e.target.value)}
                            className="min-h-[120px] text-sm leading-relaxed bg-background"
                          />
                        ) : (
                          <div className="text-sm text-foreground leading-relaxed">
                            {renderMarkdown(editablePrompt || enhancedData.enhancedPrompt)}
                          </div>
                        )}

                        {/* Mood and Key Elements */}
                        {(enhancedData.mood || keyElementsList.length > 0) && (
                          <div className="mt-4 pt-3 border-t border-border/50 space-y-2">
                            {enhancedData.mood && (
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                                  Mood:
                                </span>
                                <Badge variant="secondary" className="text-[11px] font-normal">
                                  {enhancedData.mood}
                                </Badge>
                              </div>
                            )}
                            {keyElementsList.length > 0 && (
                              <div className="flex items-start gap-2 flex-wrap">
                                <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mt-1">
                                  Elements:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {keyElementsList.map((el, i) => (
                                    <Badge
                                      key={i}
                                      variant="outline"
                                      className="text-[10px] font-normal text-muted-foreground"
                                    >
                                      {el}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Generate Image Button */}
                    {!imageResult && !isGenerating && (
                      <div className="flex justify-center pt-2">
                        <Button
                          onClick={handleGenerate}
                          disabled={isGenerating}
                          size="lg"
                          className="gap-2 px-8 shadow-lg shadow-primary/20"
                        >
                          <HiOutlinePhoto className="w-5 h-5" />
                          Generate Image
                        </Button>
                      </div>
                    )}
                  </section>
                )}

                {/* ============================== */}
                {/* Image Generation Loading */}
                {/* ============================== */}
                {isGenerating && (
                  <section>
                    <ImageShimmer />
                  </section>
                )}

                {/* ============================== */}
                {/* Image Display */}
                {/* ============================== */}
                {imageResult && !isGenerating && (
                  <section ref={imageRef} className="space-y-4">
                    <Separator className="my-2" />

                    {/* Image Canvas */}
                    <div className="relative group">
                      <div className="rounded-xl overflow-hidden border-2 border-border bg-muted/20 shadow-xl">
                        {imageResult.imageUrl ? (
                          <img
                            src={imageResult.imageUrl}
                            alt={imageResult.description || 'Generated Ghibli-style artwork'}
                            className="w-full h-auto object-contain"
                            style={{ maxHeight: '600px' }}
                          />
                        ) : (
                          <div className="w-full aspect-[4/3] flex items-center justify-center bg-muted/30">
                            <div className="text-center">
                              <RiImageLine className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                              <p className="text-sm text-muted-foreground">
                                Image generated but URL not available
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Download button overlay */}
                        {imageResult.imageUrl && (
                          <button
                            onClick={handleDownload}
                            className="absolute top-3 right-3 p-2.5 rounded-lg bg-foreground/70 text-background hover:bg-foreground/90 transition-all opacity-0 group-hover:opacity-100 shadow-lg backdrop-blur-sm"
                            aria-label="Download image"
                          >
                            <RiDownloadLine className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Image Details */}
                    {(imageResult.description || imageResult.styleNotes) && (
                      <Card className="bg-card/60 border-border">
                        <CardContent className="p-5 space-y-3">
                          {imageResult.description && (
                            <div>
                              <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1.5">
                                Image Description
                              </p>
                              <div className="text-sm text-foreground/90 leading-relaxed">
                                {renderMarkdown(imageResult.description)}
                              </div>
                            </div>
                          )}
                          {imageResult.styleNotes && (
                            <div>
                              <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mb-1.5">
                                Style Notes
                              </p>
                              <div className="text-sm text-muted-foreground leading-relaxed">
                                {renderMarkdown(imageResult.styleNotes)}
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )}

                    {/* Generate another */}
                    <div className="flex justify-center gap-3 pt-2">
                      <Button
                        variant="outline"
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="gap-2"
                      >
                        <HiOutlinePhoto className="w-4 h-4" />
                        Regenerate
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleReset}
                        className="gap-2"
                      >
                        <RiAddLine className="w-4 h-4" />
                        New Prompt
                      </Button>
                    </div>
                  </section>
                )}

                {/* ============================== */}
                {/* Sample Data View */}
                {/* ============================== */}
                {showSampleData && !enhancedData && !isEnhancing && (
                  <section className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Separator className="flex-1" />
                      <span className="text-xs text-muted-foreground font-medium px-2">Sample Output</span>
                      <Separator className="flex-1" />
                    </div>

                    {/* Sample enhanced prompt */}
                    <Card className="bg-muted/30 border-border/60">
                      <CardContent className="p-5">
                        <p className="text-[11px] uppercase font-semibold text-muted-foreground tracking-wider mb-2">
                          Original Prompt
                        </p>
                        <p className="text-sm text-foreground/80 leading-relaxed">
                          A cat sitting on a windowsill
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border-primary/20 shadow-lg shadow-primary/5 bg-card">
                      <CardContent className="p-5">
                        <p className="text-[11px] uppercase font-semibold text-primary tracking-wider flex items-center gap-1.5 mb-3">
                          <IoSparklesSharp className="w-3 h-3" />
                          Enhanced Prompt
                        </p>
                        <p className="text-sm text-foreground leading-relaxed">
                          A fluffy calico cat perched delicately on a sun-dappled wooden windowsill, soft watercolor light filtering through sheer curtains, lush green garden visible outside with wildflowers swaying gently, hand-painted textures with warm amber and sage tones, reminiscent of Whisper of the Heart atmosphere, dust motes floating in golden afternoon light
                        </p>
                        <div className="mt-4 pt-3 border-t border-border/50 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                              Mood:
                            </span>
                            <Badge variant="secondary" className="text-[11px] font-normal">
                              Warm, peaceful, nostalgic
                            </Badge>
                          </div>
                          <div className="flex items-start gap-2 flex-wrap">
                            <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mt-1">
                              Elements:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {['Watercolor lighting', 'Wooden textures', 'Garden backdrop', 'Dust motes', 'Warm palette'].map((el, i) => (
                                <Badge key={i} variant="outline" className="text-[10px] font-normal text-muted-foreground">
                                  {el}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="flex justify-center pt-2">
                      <Button disabled size="lg" className="gap-2 px-8 opacity-50 cursor-not-allowed">
                        <HiOutlinePhoto className="w-5 h-5" />
                        Generate Image
                      </Button>
                    </div>
                  </section>
                )}

                {/* ============================== */}
                {/* Empty state for non-sample mode */}
                {/* ============================== */}
                {!showSampleData && !enhancedData && !isEnhancing && !error && (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center mb-4">
                      <IoSparklesSharp className="w-7 h-7 text-primary/40" />
                    </div>
                    <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                      Enter a prompt above to begin. Your idea will be enhanced with Ghibli-style visual details, then transformed into artwork.
                    </p>
                  </div>
                )}

                {/* Bottom spacer */}
                <div className="h-8" />
              </div>
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}

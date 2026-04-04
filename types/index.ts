export type ToolStatus = 'best' | 'works' | 'limited'

export interface ToolCompatibility {
  // [DIUPDATE] Tambah 'Other' sesuai PRD §5.2: "Label: ChatGPT Claude Gemini Perplexity Other"
  tool: 'ChatGPT' | 'Claude' | 'Gemini' | 'Perplexity' | 'Other'
  status: ToolStatus
}

export interface PromptVersion {
  id: string
  promptId: string
  versionNumber: number
  promptText: string
  exampleInput: string
  exampleOutput: string
  changelog: string
  lastTestedDate: string
  lastTestedModel: string
  createdAt: string
}

export interface Prompt {
  id: string
  title: string
  description: string
  slug: string
  categories: string[]
  tags: string[]
  toolCompatibility: ToolCompatibility[]
  youtubeUrl: string | null
  mermaidChart: string | null
  currentVersion: number
  versions: PromptVersion[]
  copyCount: number
  viewCount: number
  createdAt: string
  updatedAt: string
}

export interface Category {
  name: string
  icon: string
  description: string
}

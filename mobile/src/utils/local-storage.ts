import AsyncStorage from '@react-native-async-storage/async-storage'

import { damagedKey, readListForWrite } from './stored-list'

const PROGRESS_KEY = 'user_progress'

export interface LocalProgress {
  lessonId: string
  completedAt: string
  score?: number
}

/** A wrong `score` does not count: a finished lesson is worth more than its score. */
function isLocalProgress(item: unknown): item is LocalProgress {
  if (typeof item !== 'object' || item === null) return false
  const { lessonId, completedAt } = item as Partial<LocalProgress>
  return typeof lessonId === 'string' && typeof completedAt === 'string'
}

export const localProgressStorage = {
  // Get all progress, to show it. Never write this list back: a failed read gives [], and
  // entries that are not valid are skipped, or one `null` would stop the path from loading.
  async getAll(): Promise<LocalProgress[]> {
    try {
      const data = await AsyncStorage.getItem(PROGRESS_KEY)
      const parsed = data ? JSON.parse(data) : []
      return Array.isArray(parsed) ? parsed.filter(isLocalProgress) : []
    } catch (error) {
      console.error('Error getting progress from storage:', error)
      return []
    }
  },

  // Get progress for a specific lesson
  async getLessonProgress(lessonId: string): Promise<LocalProgress | null> {
    try {
      const allProgress = await this.getAll()
      return allProgress.find((p) => p.lessonId === lessonId) || null
    } catch (error) {
      console.error('Error getting lesson progress:', error)
      return null
    }
  },

  // Save progress for a lesson
  async saveLessonProgress(lessonId: string, score?: number): Promise<void> {
    try {
      const allProgress = await readListForWrite(PROGRESS_KEY, isLocalProgress)
      const existingIndex = allProgress.findIndex((p) => p.lessonId === lessonId)

      const newProgress: LocalProgress = {
        lessonId,
        completedAt: new Date().toISOString(),
        score,
      }

      if (existingIndex >= 0) {
        allProgress[existingIndex] = newProgress
      } else {
        allProgress.push(newProgress)
      }

      await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(allProgress))
    } catch (error) {
      console.error('Error saving lesson progress:', error)
      throw error
    }
  },

  // Remove progress for a lesson
  async removeLessonProgress(lessonId: string): Promise<void> {
    try {
      const allProgress = await readListForWrite(PROGRESS_KEY, isLocalProgress)
      const filteredProgress = allProgress.filter((p) => p.lessonId !== lessonId)
      await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(filteredProgress))
    } catch (error) {
      console.error('Error removing lesson progress:', error)
      throw error
    }
  },

  // Clear all progress, with the copy of any damaged text
  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([PROGRESS_KEY, damagedKey(PROGRESS_KEY)])
    } catch (error) {
      console.error('Error clearing all progress:', error)
      throw error
    }
  },

  // Get completed lesson IDs
  async getCompletedLessonIds(): Promise<string[]> {
    try {
      const allProgress = await this.getAll()
      return allProgress.map((p) => p.lessonId)
    } catch (error) {
      console.error('Error getting completed lesson IDs:', error)
      return []
    }
  },
}

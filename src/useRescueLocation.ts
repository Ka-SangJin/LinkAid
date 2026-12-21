import { useState } from 'react'

export type RescueLocation = {
  latitude: number
  longitude: number
  accuracy: number
}

export function useRescueLocation() {
  const [location, setLocation] =
    useState<RescueLocation | null>(null)

  const [locationStatus, setLocationStatus] =
    useState('위치 미확인')

  const getLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('위치 기능을 지원하지 않습니다.')
      return
    }

    setLocationStatus('위치 확인 중...')

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        })

        setLocationStatus('위치 확인 완료')
      },
      () => {
        setLocationStatus('위치 확인 실패')
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      }
    )
  }

  const clearLocation = () => {
    setLocation(null)
    setLocationStatus('위치 미확인')
  }

  return {
    location,
    locationStatus,
    getLocation,
    clearLocation,
  }
}
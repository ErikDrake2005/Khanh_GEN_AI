
import { useState, useCallback } from 'react';

interface Location {
    latitude: number;
    longitude: number;
}

// FIX: Export the useGeolocation hook.
export const useGeolocation = () => {
    const [location, setLocation] = useState<Location | null>(null);
    const [error, setError] = useState<string | null>(null);

    const requestLocation = useCallback(() => {
        return new Promise<void>((resolve, reject) => {
            if (!navigator.geolocation) {
                setError("Trình duyệt không hỗ trợ định vị.");
                reject("Trình duyệt không hỗ trợ định vị.");
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setLocation({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                    });
                    setError(null);
                    resolve();
                },
                (err) => {
                    let errorMessage = "Đã xảy ra lỗi không xác định.";
                    switch (err.code) {
                        case err.PERMISSION_DENIED:
                            errorMessage = "Bạn đã từ chối quyền truy cập vị trí.";
                            break;
                        case err.POSITION_UNAVAILABLE:
                            errorMessage = "Thông tin vị trí không khả dụng.";
                            break;
                        case err.TIMEOUT:
                            errorMessage = "Yêu cầu vị trí đã hết hạn.";
                            break;
                    }
                    setError(errorMessage);
                    reject(errorMessage);
                }
            );
        });
    }, []);

    return { location, error, requestLocation };
};

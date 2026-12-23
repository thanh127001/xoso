(() => {
    // Chuyển mode sang "real" khi Backend API thật đã sẵn sàng.
    const API_CONFIG = {
        mode: "mock",
        baseUrl: "",
        endpoints: {
            mock: {
                regions: "data/regions.json",
                stations: "data/stations.json",
                results: "data/results.json"
            },
            real: {
                regions: "/api/regions",
                stations: "/api/stations",
                results: "/api/results",
                resultDates: "/api/results/dates"
            }
        }
    };

    function buildUrl(path, params = {}) {
        const url = new URL(path, API_CONFIG.baseUrl || window.location.href);
        Object.entries(params).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== "") {
                url.searchParams.set(key, value);
            }
        });
        return url.toString();
    }

    async function requestJson(path, params = {}) {
        const response = await fetch(buildUrl(path, params), {
            headers: { "Accept": "application/json" }
        });

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }

        const payload = await response.json();
        if (payload && typeof payload === "object" && "success" in payload) {
            if (!payload.success) {
                throw new Error(payload.message || "API trả về lỗi.");
            }
            return payload.data;
        }

        // Mock JSON hiện tại là mảng thuần; real API có thể trả { success, data }.
        return payload;
    }

    const activeEndpoints = API_CONFIG.endpoints[API_CONFIG.mode];
    if (!activeEndpoints) {
        throw new Error(`API mode không hợp lệ: ${API_CONFIG.mode}`);
    }

    const api = {
        config: API_CONFIG,

        getRegions() {
            return requestJson(activeEndpoints.regions);
        },

        getStations(params = {}) {
            return requestJson(activeEndpoints.stations, params);
        },

        getResults(params = {}) {
            return requestJson(activeEndpoints.results, params);
        },

        async getResultDates(params = {}) {
            if (API_CONFIG.mode === "real") {
                return requestJson(activeEndpoints.resultDates, params);
            }

            const [allResults, allStations] = await Promise.all([
                requestJson(activeEndpoints.results),
                requestJson(activeEndpoints.stations)
            ]);
            const stationById = new Map(allStations.map(station => [station.id, station]));
            return [...new Set(allResults
                .filter(result => {
                    const station = stationById.get(result.stationId);
                    return station &&
                        (!params.regionId || station.regionId === params.regionId) &&
                        (!params.stationId || station.id === params.stationId);
                })
                .map(result => result.date))].sort();
        }
    };

    window.LotteryApi = Object.freeze(api);
})();

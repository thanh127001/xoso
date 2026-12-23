(() => {
    const regionFilter = document.getElementById("regionFilter");
    const stationFilter = document.getElementById("stationFilter");
    const stationSearch = document.getElementById("stationSearch");
    const stationOptions = document.getElementById("stationOptions");
    const stationDropdownButton = document.getElementById("stationDropdownButton");
    const stationDropdownLabel = document.getElementById("stationDropdownLabel");
    const dateFilter = document.getElementById("dateFilter");
    const ticketNumber = document.getElementById("ticketNumber");
    const resultsSummary = document.getElementById("resultsSummary");
    const resultsContainer = document.getElementById("resultsContainer");
    const searchForm = document.querySelector(".card-body form");

    let regions = [];
    let stations = [];
    let results = [];
    let datePicker = null;

    function normalizeText(value) {
        return String(value ?? "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/gi, "d")
            .toLocaleLowerCase("vi")
            .trim();
    }

    function makeElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function getLocalDateString() {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    }

    function formatDateLabel(value) {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);
        const weekdays = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
        return `${weekdays[date.getDay()]}, ngày ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
    }

    function populateRegions() {
        regionFilter.replaceChildren(new Option("Tất cả các miền", ""));
        regions.slice().sort((a, b) => a.sort - b.sort)
            .forEach(region => regionFilter.add(new Option(region.name, region.id)));
    }

    function renderStationOptions() {
        const selectedRegion = regionFilter.value;
        const keyword = normalizeText(stationSearch.value);
        const availableStations = stations
            .filter(station =>
                (!selectedRegion || station.regionId === selectedRegion) &&
                (!keyword || normalizeText(station.nameNoAccent).includes(keyword))
            )
            .sort((a, b) => a.sort - b.sort);

        stationOptions.replaceChildren();
        const allButton = makeElement("button", "dropdown-item rounded", "Tất cả các đài");
        allButton.type = "button";
        allButton.dataset.station = "";
        allButton.addEventListener("click", () => selectStation("", "Tất cả các đài"));
        stationOptions.append(allButton);

        availableStations.forEach(station => {
            const button = makeElement("button", "dropdown-item rounded", station.name);
            button.type = "button";
            button.dataset.station = station.id;
            button.addEventListener("click", () => selectStation(station.id, station.name));
            stationOptions.append(button);
        });

        if (availableStations.length === 0) {
            stationOptions.append(makeElement("span", "dropdown-item-text small text-body-secondary", "Không tìm thấy đài phù hợp."));
        }
    }

    function selectStation(value, label) {
        stationFilter.value = value;
        stationDropdownLabel.textContent = label;
        stationSearch.value = "";
        renderStationOptions();
        bootstrap.Dropdown.getOrCreateInstance(stationDropdownButton).hide();
        if (datePicker) datePicker.redraw();
    }

    function getAvailableResultDates() {
        const selectedRegion = regionFilter.value;
        const selectedStation = stationFilter.value;
        const stationById = new Map(stations.map(station => [station.id, station]));
        return new Set(results.filter(record => {
            const station = stationById.get(record.stationId);
            return station && (!selectedRegion || station.regionId === selectedRegion) && (!selectedStation || station.id === selectedStation);
        }).map(record => record.date));
    }

    function initializeDatePicker() {
        datePicker = flatpickr(dateFilter, {
            locale: flatpickr.l10ns.vn,
            altInput: true,
            altInputClass: "form-control",
            altFormat: "d/m/Y",
            dateFormat: "Y-m-d",
            maxDate: "today",
            disableMobile: true,
            onReady: (selectedDates, dateStr, instance) => {
                instance.altInput.id = "dateFilterDisplay";
                instance.altInput.setAttribute("aria-label", "Lọc theo ngày");
            },
            onDayCreate: (dateObj, dateStr, instance, dayElem) => {
                const date = dayElem.dateObj;
                const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                if (getAvailableResultDates().has(localDate)) {
                    dayElem.classList.add("has-result");
                    dayElem.setAttribute("title", "Có kết quả xổ số");
                }
            }
        });
    }

    function applyQueryParameters() {
        const params = new URLSearchParams(window.location.search);
        const requestedRegion = params.get("region") || "";
        const requestedStation = params.get("station") || "";
        const requestedDate = params.get("date") || "";
        const requestedNumber = params.get("ticketNumber") || "";

        regionFilter.value = regions.some(region => region.id === requestedRegion) ? requestedRegion : "";
        const station = stations.find(item => item.id === requestedStation);
        if (station && (!regionFilter.value || station.regionId === regionFilter.value)) {
            stationFilter.value = station.id;
            stationDropdownLabel.textContent = station.name;
        } else {
            stationFilter.value = "";
            stationDropdownLabel.textContent = "Tất cả các đài";
        }

        const validDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : "";
        if (datePicker) datePicker.setDate(validDate, false, "Y-m-d");
        else dateFilter.value = validDate;
        ticketNumber.value = requestedNumber.replace(/\D/g, "").slice(0, 6);
        renderStationOptions();
    }

    function appendPrizeTable(record, searchNumber) {
        const table = makeElement("table", "table table-bordered table-striped text-center align-middle mb-0");
        const tbody = document.createElement("tbody");

        record.prizes.forEach((prize, index) => {
            const row = document.createElement("tr");
            const heading = makeElement("th", index === 0 ? "table-lucky-highlight text-nowrap" : "table-light text-nowrap", prize.label);
            heading.scope = "row";
            const cell = document.createElement("td");
            cell.className = index === 0 ? "fw-bold fs-5 text-lucky" : "fw-semibold";

            prize.numbers.forEach((number, numberIndex) => {
                if (numberIndex > 0) cell.append(document.createTextNode(" - "));
                const span = document.createElement("span");
                span.textContent = number;
                if (searchNumber && number.includes(searchNumber)) {
                    span.classList.add("text-danger", "fw-bold", "text-decoration-underline");
                }
                cell.append(span);
            });

            row.append(heading, cell);
            tbody.append(row);
        });

        table.append(tbody);
        return table;
    }

    function renderResults() {
        const selectedRegion = regionFilter.value;
        const selectedStation = stationFilter.value;
        const selectedDate = dateFilter.value;
        const searchNumber = ticketNumber.value.replace(/\D/g, "");

        let filtered = results.filter(record => {
            const station = stations.find(item => item.id === record.stationId);
            if (!station) return false;
            return (!selectedRegion || station.regionId === selectedRegion) &&
                (!selectedStation || station.id === selectedStation) &&
                (!selectedDate || record.date === selectedDate) &&
                (!searchNumber || record.prizes.some(prize =>
                    prize.numbers.some(number => number.includes(searchNumber))
                ));
        });

        filtered.sort((a, b) => b.date.localeCompare(a.date) || a.stationId.localeCompare(b.stationId));

        const hasFilters = Boolean(selectedRegion || selectedStation || selectedDate || searchNumber);
        const totalMatches = filtered.length;
        if (!hasFilters) filtered = filtered.slice(0, 7);

        resultsContainer.replaceChildren();
        if (filtered.length === 0) {
            resultsSummary.textContent = "Không tìm thấy kết quả phù hợp với điều kiện tra cứu.";
            resultsContainer.append(makeElement("div", "alert alert-light border mb-0", "Không có dữ liệu cho miền, đài, ngày hoặc số dự thưởng đã chọn."));
            return;
        }

        resultsSummary.textContent = hasFilters
            ? `Tìm thấy ${totalMatches} kỳ quay phù hợp.`
            : `Đang hiển thị ${filtered.length} kỳ quay mới nhất trong dữ liệu mẫu (tối đa 7). Có ${totalMatches} kỳ quay.`;

        filtered.forEach(record => {
            const station = stations.find(item => item.id === record.stationId);
            const region = regions.find(item => item.id === station.regionId);
            const card = makeElement("div", "card shadow-sm");
            const header = makeElement("div", "card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-3");
            const dateLabel = makeElement("div", "d-flex align-items-center flex-wrap gap-2 small text-body-secondary");
            if (record.date === getLocalDateString()) {
                dateLabel.append(makeElement("span", "badge text-bg-primary", "Hôm nay"));
            }
            dateLabel.append(makeElement("span", "", formatDateLabel(record.date)));

            header.append(
                makeElement("h3", "h6 mb-0", `Kết quả xổ số ${region.name} - ${station.name}`),
                dateLabel
            );
            const responsive = makeElement("div", "table-responsive");
            responsive.append(appendPrizeTable(record, searchNumber));
            card.append(header, responsive);
            resultsContainer.append(card);
        });
    }

    async function initialize() {
        try {
            [regions, stations, results] = await Promise.all([
                LotteryApi.getRegions(),
                LotteryApi.getStations(),
                LotteryApi.getResults()
            ]);

            populateRegions();
            initializeDatePicker();
            applyQueryParameters();

            regionFilter.addEventListener("change", () => {
                const selectedStation = stations.find(station => station.id === stationFilter.value);
                if (selectedStation && regionFilter.value && selectedStation.regionId !== regionFilter.value) {
                    stationFilter.value = "";
                    stationDropdownLabel.textContent = "Tất cả các đài";
                }
                stationSearch.value = "";
                renderStationOptions();
                if (datePicker) datePicker.redraw();
            });

            stationSearch.addEventListener("input", renderStationOptions);
            document.querySelector(".dropdown-menu[aria-labelledby='stationDropdownButton']").addEventListener("click", event => {
                event.stopPropagation();
            });
            stationDropdownButton.addEventListener("shown.bs.dropdown", () => stationSearch.focus());

            searchForm.addEventListener("submit", event => {
                ticketNumber.value = ticketNumber.value.replace(/\D/g, "").slice(0, 6);
            });

            renderResults();
        } catch (error) {
            console.error("Lỗi tải dữ liệu xổ số:", error);
            resultsSummary.textContent = "Không thể tải dữ liệu xổ số.";
            resultsContainer.append(makeElement("div", "alert alert-danger mb-0", "Đã xảy ra lỗi khi tải dữ liệu. Vui lòng kiểm tra các tệp JSON trong thư mục data."));
        }
    }

    initialize();
})();
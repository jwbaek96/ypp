// 동적으로 로드될 Apps Script URL
let ESG_APPS_SCRIPT_URL = null;

// Apps Script URL을 동적으로 가져오기
async function getEsgAppsScriptUrl() {
    if (ESG_APPS_SCRIPT_URL) {
        return ESG_APPS_SCRIPT_URL; // 이미 로드된 경우 캐시된 값 사용
    }

    try {
        // YPP Config가 로드되어 있는지 확인
        if (!window.YPPConfig) {
            throw new Error('YPP Config가 로드되지 않았습니다.');
        }

        // Company Apps Script URL 가져오기 (ESG 사회공헌 데이터도 같은 Apps Script에서 제공)
        // window.YPPConfig.get()은 Promise를 반환합니다
        ESG_APPS_SCRIPT_URL = await window.YPPConfig.get('COMPANY');
        console.log('✅ ESG Apps Script URL 로드 완료:', ESG_APPS_SCRIPT_URL);
        return ESG_APPS_SCRIPT_URL;
    } catch (error) {
        console.error('💥 ESG Apps Script URL 로드 실패:', error);
        throw error; // 에러를 상위로 전파
    }
}

/**
 * ESG 사회공헌 데이터 매니저 클래스
 */
class EsgSocialContributionDataManager {
    constructor() {
        this.socialContributionData = null;
        this.isLoading = false;
    }
    
    // 로딩 스피너 표시
    showLoadingSpinner() {
        const container = document.querySelector('.social-contribution-container');
        if (container) {
            const spinner = document.createElement('div');
            spinner.className = 'social-contribution-loading-spinner';
            spinner.innerHTML = '<p data-kor="데이터를 불러오는 중..." data-eng="Loading data...">데이터를 불러오는 중...</p>';
            container.insertBefore(spinner, container.firstChild);
        }
    }
    
    // 로딩 스피너 숨김
    hideLoadingSpinner() {
        const spinner = document.querySelector('.social-contribution-loading-spinner');
        if (spinner) {
            spinner.remove();
        }
    }
    
    // Apps Script에서 사회공헌 데이터 로드
    async loadSocialContributionData() {
        if (this.isLoading) return;
        this.isLoading = true;
        
        // 로딩 스피너 표시
        this.showLoadingSpinner();
        
        try {
            console.log('📊 ESG 사회공헌 데이터 로딩 시작...');
            // 동적으로 Apps Script URL 가져오기
            const baseUrl = await getEsgAppsScriptUrl();
            const url = `${baseUrl}?sheet=esg-social-contribution&action=getData`;
            
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            console.log('📋 ESG 사회공헌 API 응답:', result);
            
            if (!result.success) {
                throw new Error(result.error || 'API 요청 실패');
            }
            
            this.socialContributionData = result.data;
            console.log(`✅ ESG 사회공헌 데이터 ${this.socialContributionData.data.length}개 로드 완료`);
            
            // 사회공헌 섹션 렌더링
            this.renderSocialContributionSection();
            
            // 로딩 스피너 숨김
            this.hideLoadingSpinner();
            
            return true;
            
        } catch (error) {
            console.error('💥 ESG 사회공헌 데이터 로드 실패:', error);
            this.hideLoadingSpinner();
            this.showErrorMessage();
            return false;
        } finally {
            this.isLoading = false;
        }
    }
    
    // 사회공헌 섹션 렌더링
    renderSocialContributionSection() {
        try {
            if (!this.socialContributionData || !this.socialContributionData.data) {
                console.error('🚫 ESG 사회공헌 데이터가 없습니다');
                return;
            }
            
            console.log(`📋 ESG 사회공헌 데이터 ${this.socialContributionData.data.length}개 렌더링 시작`);
            
            // 현재 언어 확인
            const currentLanguage = localStorage.getItem('selectedLanguage') || 'ko';
            
            // 한글과 영문 데이터 분리
            const korData = this.socialContributionData.data.filter(item => item.language === 'KR');
            const engData = this.socialContributionData.data.filter(item => item.language === 'EN');
            
            // 연도별로 데이터 그룹화 (한글 기준)
            const groupedData = this.groupDataByYear(korData);
            
            // 기존 동적 리스트 항목 제거
            const container = document.querySelector('.contribution-history');
            if (container) {
                const dynamicItems = container.querySelectorAll('li[data-dynamic="true"]');
                dynamicItems.forEach(item => item.remove());
            }
            
            // 연도별로 렌더링
            Object.keys(groupedData).sort((a, b) => {
                // 연도를 숫자로 변환하여 내림차순 정렬
                const aNum = parseInt(a.match(/\d+/)[0]);
                const bNum = parseInt(b.match(/\d+/)[0]);
                return bNum - aNum;
            }).forEach(yearKey => {
                const items = groupedData[yearKey];
                const liElement = this.createContributionListItem(yearKey, items, engData);
                if (liElement) {
                    container.appendChild(liElement);
                }
            });
            
            console.log('✅ ESG 사회공헌 섹션 렌더링 완료');
            
            // 현재 언어로 업데이트
            this.updateLanguage(currentLanguage);
            
        } catch (error) {
            console.error('💥 ESG 사회공헌 섹션 렌더링 실패:', error);
        }
    }
    
    // 연도별로 데이터 그룹화
    groupDataByYear(data) {
        const grouped = {};
        
        data.forEach(item => {
            const year = item.year || '';
            if (!grouped[year]) {
                grouped[year] = [];
            }
            grouped[year].push(item);
        });
        
        return grouped;
    }
    
    // 연도별 리스트 아이템 생성
    createContributionListItem(year, korItems, engData) {
        try {
            const liElement = document.createElement('li');
            liElement.setAttribute('data-dynamic', 'true');
            
            // 연도 배지 생성
            const yearSpan = document.createElement('span');
            yearSpan.className = 'contribution-year';
            yearSpan.textContent = year;
            
            // 언어별 연도 표기가 달라도 같은 시트 행을 기준으로 연결
            const engYear = engData.find(engItem =>
                korItems.some(korItem => korItem._rowNumber === engItem._rowNumber)
            );
            if (engYear) {
                yearSpan.setAttribute('data-eng', engYear.year);
                yearSpan.setAttribute('data-kor', year);
            }
            
            liElement.appendChild(yearSpan);
            
            // 설명 리스트 생성
            const ulElement = document.createElement('ul');
            
            korItems.forEach(item => {
                // 줄바꿈(\n)으로 분리된 각 항목을 개별 li로 생성
                const descriptions = item.description.split('\n').filter(desc => desc.trim() !== '');
                const engItem = engData.find(engRecord =>
                    item._rowNumber !== undefined
                        ? engRecord._rowNumber === item._rowNumber
                        : engRecord.year === year
                );
                const engDescriptions = engItem && engItem.description
                    ? engItem.description.split('\n').filter(desc => desc.trim() !== '')
                    : [];
                
                descriptions.forEach((description, descIndex) => {
                    const contentLi = document.createElement('li');
                    contentLi.setAttribute('data-kor', description.trim());
                    
                    if (engDescriptions[descIndex]) {
                        contentLi.setAttribute('data-eng', engDescriptions[descIndex].trim());
                    }
                    
                    contentLi.textContent = description.trim();
                    ulElement.appendChild(contentLi);
                });
            });
            
            liElement.appendChild(ulElement);
            
            return liElement;
            
        } catch (error) {
            console.error(`💥 연도 ${year} 리스트 아이템 생성 실패:`, error);
            return null;
        }
    }
    
    // 언어 업데이트
    updateLanguage(language) {
        try {
            // 연도 배지 업데이트
            const yearBadges = document.querySelectorAll('.contribution-year[data-eng][data-kor]');
            yearBadges.forEach(badge => {
                if (language === 'en') {
                    badge.textContent = badge.getAttribute('data-eng');
                } else {
                    badge.textContent = badge.getAttribute('data-kor');
                }
            });
            
            // 설명 텍스트 업데이트
            const descriptions = document.querySelectorAll('.contribution-history li[data-kor][data-eng]');
            descriptions.forEach(item => {
                if (language === 'en') {
                    item.textContent = item.getAttribute('data-eng');
                } else {
                    item.textContent = item.getAttribute('data-kor');
                }
            });
            
            console.log(`✅ ESG 사회공헌 언어 전환 완료: ${language}`);
            
        } catch (error) {
            console.error('💥 ESG 사회공헌 언어 전환 실패:', error);
        }
    }
    
    // 에러 메시지 표시
    showErrorMessage() {
        try {
            const container = document.querySelector('.social-contribution-container');
            if (container) {
                const errorDiv = document.createElement('div');
                errorDiv.className = 'error-message';
                errorDiv.innerHTML = `
                    <p data-eng="Failed to load social contribution data. Please try again later." 
                       data-kor="사회공헌 데이터를 불러오는데 실패했습니다. 나중에 다시 시도해주세요.">
                        사회공헌 데이터를 불러오는데 실패했습니다. 나중에 다시 시도해주세요.
                    </p>
                    <button onclick="esgSocialContributionDataManager.loadSocialContributionData()" 
                            data-eng="Retry" 
                            data-kor="다시 시도">
                        다시 시도
                    </button>
                `;
                
                // 에러 메시지를 사회공헌 컨테이너 상단에 추가
                container.insertBefore(errorDiv, container.firstChild);
            }
        } catch (error) {
            console.error('💥 에러 메시지 표시 실패:', error);
        }
    }
}

// 전역 변수
let esgSocialContributionDataManager = null;

/**
 * ESG 사회공헌 데이터 로드 함수 (외부 호출용)
 */
async function loadEsgSocialContributionData() {
    if (!esgSocialContributionDataManager) {
        esgSocialContributionDataManager = new EsgSocialContributionDataManager();
    }
    return await esgSocialContributionDataManager.loadSocialContributionData();
}

/**
 * 언어 전환 지원 함수
 */
function updateEsgSocialContributionLanguage(language) {
    if (esgSocialContributionDataManager) {
        esgSocialContributionDataManager.updateLanguage(language);
    }
}

/**
 * 페이지 로드 시 자동 초기화
 */
document.addEventListener('DOMContentLoaded', function() {
    // 사회공헌 섹션이 있는 페이지에서만 실행
    if (document.querySelector('#social-contribution')) {
        console.log('🎯 ESG 사회공헌 섹션 감지 - 데이터 로딩 준비');
        
        // YPP Config 및 사회공헌 컨테이너 로딩 확인
        const initWhenReady = async () => {
            if (window.YPPConfig && document.querySelector('.social-contribution-container')) {
                try {
                    await loadEsgSocialContributionData();
                    return true;
                } catch (error) {
                    console.error('ESG 사회공헌 데이터 로딩 실패:', error);
                    return true; // 에러가 발생해도 초기화는 완료된 것으로 처리
                }
            }
            return false;
        };

        // 즉시 확인
        initWhenReady().then(success => {
            if (!success) {
                // 주기적 확인
                const checkReady = setInterval(async () => {
                    if (await initWhenReady()) {
                        clearInterval(checkReady);
                    }
                }, 100);
                
                // 타임아웃 설정 (5초 후 강제 초기화)
                setTimeout(() => {
                    clearInterval(checkReady);
                    console.warn('YPP Config 로드 대기 시간 초과');
                }, 5000);
            }
        });
        
        // 언어 전환 이벤트 리스너 추가
        document.addEventListener('languageChanged', (e) => {
            updateEsgSocialContributionLanguage(e.detail.language);
        });
        
        // 기존 언어 전환 시스템과 연동
        const currentLanguage = localStorage.getItem('selectedLanguage') || 'ko';
        setTimeout(() => {
            updateEsgSocialContributionLanguage(currentLanguage);
        }, 1000);
    }
});

// 전역 함수 내보내기
window.loadEsgSocialContributionData = loadEsgSocialContributionData;
window.updateEsgSocialContributionLanguage = updateEsgSocialContributionLanguage;
window.EsgSocialContributionDataManager = EsgSocialContributionDataManager;

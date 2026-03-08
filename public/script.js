const { createApp, ref, onMounted, onUnmounted, computed } = Vue;

createApp({
    setup() {
        // State
        const ticketCount = ref(50);
        const currentGift = ref(null);
        const allGifts = ref([]);
        const takenTickets = ref([]);
        const isFinished = ref(false);

        // Animation State
        const displayNumber = ref('00');
        const isRolling = ref(false);
        const isStopping = ref(false);
        const showResultModal = ref(false);
        const resultNumber = ref(null);
        
        let animationFrameId = null;
        let resetClickCount = 0;
        let resetTimer = null;

        // Fetch initial state
        const fetchState = async () => {
            try {
                const res = await axios.get('/api/state');
                ticketCount.value = res.data.ticketCount;
                currentGift.value = res.data.currentGift;
                takenTickets.value = res.data.takenTickets;
                isFinished.value = res.data.isFinished;
                allGifts.value = res.data.allGifts;

                if (!isFinished.value) {
                    displayNumber.value = '00';
                }
            } catch (error) {
                console.error('Failed to fetch state:', error);
                alert('无法连接服务器，请检查网络');
            }
        };

        // Helper to get available tickets
        const getAvailableTickets = () => {
            const all = [];
            for (let i = 1; i <= ticketCount.value; i++) {
                if (!takenTickets.value.includes(i)) {
                    all.push(i);
                }
            }
            return all;
        };

        // Start Rolling Animation
        const startRolling = () => {
            if (isFinished.value) return;
            
            const pool = getAvailableTickets();
            if (pool.length === 0) return;

            isRolling.value = true;
            isStopping.value = false;
            
            const animate = () => {
                // Randomly pick from available pool
                const randomIndex = Math.floor(Math.random() * pool.length);
                displayNumber.value = pool[randomIndex];
                animationFrameId = requestAnimationFrame(animate);
            };
            animate();
        };

        // Stop Rolling
        const stopRolling = async () => {
            if (isStopping.value) return;
            isStopping.value = true;

            try {
                // Call API to get the winner
                const res = await axios.post('/api/draw');
                const winner = res.data.winner;
                
                // Start slow down animation
                cancelAnimationFrame(animationFrameId);
                slowDownAnimation(winner);
                
            } catch (error) {
                console.error('Draw error:', error);
                isRolling.value = false;
                isStopping.value = false;
                alert(error.response?.data?.error || '抽奖失败，请重试');
            }
        };

        // Slow down effect
        const slowDownAnimation = (targetNumber) => {
            let speed = 50; // Initial delay in ms
            let steps = 0;
            const maxSteps = 20; // How many steps before stopping
            const pool = getAvailableTickets();

            const runStep = () => {
                // Show random numbers from pool
                if (pool.length > 0) {
                    const randomIndex = Math.floor(Math.random() * pool.length);
                    displayNumber.value = pool[randomIndex];
                }
                
                steps++;
                speed += steps * 5; // Increase delay (slow down)

                if (steps < maxSteps) {
                    setTimeout(runStep, speed);
                } else {
                    // Final stop
                    displayNumber.value = targetNumber;
                    resultNumber.value = targetNumber;
                    setTimeout(() => {
                        showResultModal.value = true;
                        isRolling.value = false;
                        isStopping.value = false;
                    }, 500); // Small pause before modal
                }
            };
            
            runStep();
        };

        // Confirm Result
        const confirmResult = async () => {
            showResultModal.value = false;
            await fetchState(); // Refresh state for next round
        };

        // Hidden Reset Logic (5 clicks within 2 seconds)
        const handleHiddenReset = async () => {
            // First click starts the timer
            if (resetClickCount === 0) {
                resetTimer = setTimeout(() => {
                    resetClickCount = 0;
                }, 2000);
            }
            
            resetClickCount++;

            if (resetClickCount >= 5) {
                // Clear timer immediately
                if (resetTimer) clearTimeout(resetTimer);
                resetClickCount = 0;

                const confirmed = confirm('【管理员模式】确定要重置所有抽奖数据吗？');
                if (confirmed) {
                    try {
                        await axios.post('/api/reset');
                        alert('数据已重置');
                        window.location.reload();
                    } catch (error) {
                        alert('重置失败');
                    }
                }
            }
        };

        onMounted(() => {
            fetchState();
            window.addEventListener('keydown', handleKeydown);
        });

        onUnmounted(() => {
            window.removeEventListener('keydown', handleKeydown);
        });

        // Keyboard control
        const handleKeydown = (event) => {
            if (event.code === 'Space') {
                event.preventDefault(); // Prevent scrolling

                // If modal is showing, confirm result
                if (showResultModal.value) {
                    confirmResult();
                    return;
                }

                // If finished, do nothing
                if (isFinished.value) return;

                // Toggle rolling
                if (isRolling.value) {
                    if (!isStopping.value) {
                        stopRolling();
                    }
                } else {
                    startRolling();
                }
            }
        };

        return {
            ticketCount,
            currentGift,
            allGifts,
            isFinished,
            displayNumber,
            isRolling,
            isStopping,
            showResultModal,
            resultNumber,
            startRolling,
            stopRolling,
            confirmResult,
            handleHiddenReset
        };
    }
}).mount('#app');

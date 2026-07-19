////////////////////////
// Generates the dot patterns for the hero section
const dotsContainer = document.querySelector('.cultural-hub-hero-dots');
const numberOfDots = 50;

for (let i = 0; i < numberOfDots; i++) {
    const dot = document.createElement('div');
    dot.className = 'cultural-hub-hero-dot';
    dot.style.left = `${Math.random() * 100}%`;
    dot.style.top = `${Math.random() * 100}%`;
    dotsContainer.appendChild(dot);
}







// Particle System
const particlesContainer = document.querySelector('.cultural-hub-vision-particles');
const particleCount = 30;

function createParticles() {
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'cultural-hub-vision-particle';

        // Random positioning
        particle.style.left = `${Math.random() * 100}%`;
        particle.style.top = `${Math.random() * 100}%`;

        // Random animation
        particle.style.animation = `particleFloat ${5 + Math.random() * 10}s infinite alternate`;
        particle.style.animationDelay = `${Math.random() * 5}s`;

        particlesContainer.appendChild(particle);
    }
}

// Custom Cursor
const cursor = document.querySelector('.cultural-hub-vision-cursor');
const challenges = document.querySelectorAll('.cultural-hub-vision-challenge');

document.addEventListener('mousemove', (e) => {
    cursor.style.left = e.clientX + 'px';
    cursor.style.top = e.clientY + 'px';
});

challenges.forEach(challenge => {
    challenge.addEventListener('mouseenter', () => {
        cursor.style.opacity = '1';
        cursor.style.transform = 'translate(-50%, -50%) scale(1.5)';
    });

    challenge.addEventListener('mouseleave', () => {
        cursor.style.opacity = '0';
        cursor.style.transform = 'translate(-50%, -50%) scale(1)';
    });
});

// Statistics Counter Animation
const stats = document.querySelectorAll('.cultural-hub-vision-stat-number');

function animateStats() {
    stats.forEach(stat => {
        const target = parseInt(stat.getAttribute('data-target'));
        const duration = 2000; // 2 seconds
        const increment = target / (duration / 16); // 60fps
        let current = 0;

        const updateCounter = () => {
            if (current < target) {
                current += increment;
                stat.textContent = Math.floor(current);
                requestAnimationFrame(updateCounter);
            } else {
                stat.textContent = target;
            }
        };

        updateCounter();
    });
}

// Intersection Observer for animations
const observerOptions = {
    threshold: 0.2
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            if (entry.target.classList.contains('cultural-hub-vision-stats')) {
                animateStats();
            }
        }
    });
}, observerOptions);

observer.observe(document.querySelector('.cultural-hub-vision-stats'));

// Initialize particles
createParticles();






// Generate decorative dots
const createDots = () => {
    const dotsContainer = document.getElementById('solutionsDots');
    const numberOfDots = 30;

    for (let i = 0; i < numberOfDots; i++) {
        const dot = document.createElement('div');
        dot.className = 'solutions-dot';

        // Random positioning
        dot.style.left = `${Math.random() * 100}%`;
        dot.style.top = `${Math.random() * 100}%`;

        dotsContainer.appendChild(dot);
    }
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    createDots();
});




// Initialize charts
document.addEventListener('DOMContentLoaded', () => {
    // Create animated bar charts
    const charts = document.querySelectorAll('.case-study-chart');
    charts.forEach(chart => {
        const bars = chart.querySelectorAll('.case-study-chart-bar');
        bars.forEach(bar => {
            const value = bar.getAttribute('data-value');
            bar.style.height = `${value}%`;
        });
    });
});




// Metrics Animation
document.addEventListener('DOMContentLoaded', () => {
    const metrics = document.querySelectorAll('.investment-metric-value');

    metrics.forEach(metric => {
        const value = metric.textContent;
        metric.style.opacity = '0';

        setTimeout(() => {
            metric.style.opacity = '1';
            metric.style.transform = 'translateY(0)';
        }, 300);
    });
});

// Enhanced Card Interactions
const investmentCards = document.querySelectorAll('.investment-card');
investmentCards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
        const { left, top, width, height } = card.getBoundingClientRect();
        const x = (e.clientX - left) / width;
        const y = (e.clientY - top) / height;

        const tiltX = (y - 0.5) * 5;
        const tiltY = (x - 0.5) * 5;

        card.style.transform = `
            perspective(1000px)
            rotateX(${tiltX}deg)
            rotateY(${tiltY}deg)
            translateY(-10px)
        `;
    });

    card.addEventListener('mouseleave', () => {
        card.style.transform = '';
    });
});

// Smooth Scroll for CTA Links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth'
            });
        }
    });
});












// Initialize stat counters
document.addEventListener('DOMContentLoaded', () => {
    const stats = document.querySelectorAll('.stat-value');

    stats.forEach(stat => {
        const value = parseInt(stat.textContent);
        let current = 0;
        const increment = value / 50;
        const duration = 1500;
        const interval = duration / 50;

        const counter = setInterval(() => {
            current += increment;
            if (current >= value) {
                stat.textContent = value;
                clearInterval(counter);
            } else {
                stat.textContent = Math.floor(current);
            }
        }, interval);
    });
});

// Initiative hover animations
const initiatives = document.querySelectorAll('.cultural-initiative');
initiatives.forEach(initiative => {
    initiative.addEventListener('mouseenter', () => {
        initiative.style.transform = 'translateY(-5px)';
    });

    initiative.addEventListener('mouseleave', () => {
        initiative.style.transform = '';
    });
});
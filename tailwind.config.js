import defaultTheme from 'tailwindcss/defaultTheme';

// Gris de toute l'interface, teintés du même vert d'eau que le site vitrine.
const neutre = {
    50: '#f4f8f6',
    100: '#e9f0ee',
    200: '#dce6e3',
    300: '#c3d5cf',
    400: '#93aaa3',
    500: '#647c75',
    600: '#48605a',
    700: '#2b433d',
    800: '#1a2f2a',
    900: '#11231f',
    950: '#0a1714',
};

/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ['class'],
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    prefix: '',
    theme: {
    	container: {
    		center: true,
    		padding: '2rem',
    		screens: {
    			'2xl': '1400px'
    		}
    	},
    	extend: {
    		fontFamily: {
    			sans: [
    				"'Hanken Grotesk Variable'",
                    ...defaultTheme.fontFamily.sans
                ],
    			primary: [
    				"'Hanken Grotesk Variable'",
                    ...defaultTheme.fontFamily.sans
                ],
    			mono: [
    				"'Red Hat Mono Variable'",
                    ...defaultTheme.fontFamily.mono
                ]
    		},
    		colors: {
    			border: 'hsl(var(--border))',
    			input: 'hsl(var(--input))',
    			ring: 'hsl(var(--ring))',
    			background: 'hsl(var(--background))',
    			foreground: 'hsl(var(--foreground))',
    			subtitle: 'hsl(var(--subtitle))',
    			papier: 'hsl(var(--papier))',
    			marque: {
    				DEFAULT: 'hsl(var(--marque) / <alpha-value>)',
    				vif: 'hsl(var(--marque-vif) / <alpha-value>)',
    				clair: 'hsl(var(--marque-clair) / <alpha-value>)',
    				texte: 'hsl(var(--marque-texte) / <alpha-value>)'
    			},
    			slate: neutre,
    			gray: neutre,
    			primary: {
    				DEFAULT: 'hsl(var(--primary))',
    				foreground: 'hsl(var(--primary-foreground))'
    			},
    			secondary: {
    				DEFAULT: 'hsl(var(--secondary))',
    				foreground: 'hsl(var(--secondary-foreground))'
    			},
    			destructive: {
    				DEFAULT: 'hsl(var(--destructive))',
    				foreground: 'hsl(var(--destructive-foreground))'
    			},
    			muted: {
    				DEFAULT: 'hsl(var(--muted))',
    				foreground: 'hsl(var(--muted-foreground))'
    			},
    			accent: {
    				DEFAULT: 'hsl(var(--accent))',
    				foreground: 'hsl(var(--accent-foreground))'
    			},
    			popover: {
    				DEFAULT: 'hsl(var(--popover))',
    				foreground: 'hsl(var(--popover-foreground))'
    			},
    			card: {
    				DEFAULT: 'hsl(var(--card))',
    				foreground: 'hsl(var(--card-foreground))'
    			},
    			sidebar: {
    				DEFAULT: 'hsl(var(--sidebar-background))',
    				foreground: 'hsl(var(--sidebar-foreground))',
    				primary: 'hsl(var(--sidebar-primary))',
    				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
    				accent: 'hsl(var(--sidebar-accent))',
    				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
    				border: 'hsl(var(--sidebar-border))',
    				ring: 'hsl(var(--sidebar-ring))'
    			}
    		},
    		boxShadow: {
    			flottant: '0 1px 2px hsl(var(--ombre-teinte) / 0.1), 0 24px 60px -20px hsl(var(--ombre-teinte) / 0.42)',
    			table: '0 10px 26px -14px hsl(var(--ombre-teinte) / 0.55)'
    		},
    		borderRadius: {
    			lg: 'var(--radius)',
    			md: 'calc(var(--radius) - 2px)',
    			sm: 'calc(var(--radius) - 4px)'
    		},
    		keyframes: {
    			'accordion-down': {
    				from: {
    					height: '0'
    				},
    				to: {
    					height: 'var(--radix-accordion-content-height)'
    				}
    			},
    			'accordion-up': {
    				from: {
    					height: 'var(--radix-accordion-content-height)'
    				},
    				to: {
    					height: '0'
    				}
    			},
    			scale: {
    				'0%': {
    					transform: 'scale(1)'
    				},
    				'50%': {
    					transform: 'scale(1.05)'
    				},
    				'100%': {
    					transform: 'scale(1)'
    				}
    			},
    			'scale-2': {
    				'0%': {
    					transform: 'scale(1)'
    				},
    				'50%': {
    					transform: 'scale(1.05)'
    				},
    				'100%': {
    					transform: 'scale(1)'
    				}
    			},
    			blink: {
    				'0%, 100%': {
    					opacity: '1'
    				},
    				'50%': {
    					opacity: '0'
    				}
    			}
    		},
    		animation: {
    			'accordion-down': 'accordion-down 0.2s ease-out',
    			'accordion-up': 'accordion-up 0.2s ease-out',
    			scale: 'scale 1s ease-in-out 1',
    			'scale-2': 'scale-2 1s ease-in-out 2',
    			blink: 'blink 1s infinite'
    		}
    	}
    },
    plugins: [require('tailwindcss-animate')],
};

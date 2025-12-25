import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ArrowRight, TrendingUp, BarChart3, Zap, Shield, Brain } from "lucide-react";
import { getLoginUrl } from "@/const";

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  if (isAuthenticated && user) {
    return (
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
          <div className="container flex items-center justify-between py-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-accent to-accent/60 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-accent-foreground" />
              </div>
              <h1 className="text-xl font-bold text-foreground">OMNI-TRADE-Ω</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">Welcome, {user.name || user.email}</span>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="container py-12">
          {/* Hero Section */}
          <div className="mb-16">
            <h2 className="text-4xl font-bold text-foreground mb-4">AI-Powered Trading Platform</h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl">
              Real-time market insights, automated strategies, and institutional-grade risk management.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <FeatureCard
                icon={<TrendingUp className="w-6 h-6" />}
                title="Live Market Data"
                description="Real-time price feeds across stocks, forex, and crypto"
              />
              <FeatureCard
                icon={<Brain className="w-6 h-6" />}
                title="AI Prediction"
                description="ML-powered price forecasting with technical indicators"
              />
              <FeatureCard
                icon={<Zap className="w-6 h-6" />}
                title="Automated Strategies"
                description="Build and execute custom trading strategies"
              />
              <FeatureCard
                icon={<Shield className="w-6 h-6" />}
                title="Risk Management"
                description="Advanced portfolio protection and monitoring"
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <QuickActionCard
              title="Dashboard"
              description="View your portfolio and performance metrics"
              href="#dashboard"
            />
            <QuickActionCard
              title="Strategy Builder"
              description="Create and test automated trading strategies"
              href="#strategies"
            />
            <QuickActionCard
              title="Market Analysis"
              description="Advanced charting and technical analysis tools"
              href="#analysis"
            />
          </div>
        </main>
      </div>
    );
  }

  // Landing page for unauthenticated users
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="container flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-accent to-accent/60 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-accent-foreground" />
            </div>
            <h1 className="text-xl font-bold text-foreground">OMNI-TRADE-Ω</h1>
          </div>
          <Button asChild>
            <a href={getLoginUrl()}>Sign In</a>
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container py-20">
        <div className="max-w-3xl">
          <h2 className="text-5xl font-bold text-foreground mb-6 leading-tight">
            Professional AI Trading Platform
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Experience the future of algorithmic trading with real-time market data, AI-powered predictions, and institutional-grade risk management.
          </p>
          <Button size="lg" asChild className="gap-2">
            <a href={getLoginUrl()}>
              Get Started <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container py-20 border-t border-border">
        <h3 className="text-3xl font-bold text-foreground mb-12">Powerful Features</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <FeatureCard
            icon={<TrendingUp className="w-8 h-8" />}
            title="Real-Time Market Data"
            description="Live price feeds for stocks, forex, cryptocurrencies, and commodities with sub-second latency"
          />
          <FeatureCard
            icon={<Brain className="w-8 h-8" />}
            title="AI Price Prediction"
            description="Machine learning models trained on historical data for accurate market forecasting"
          />
          <FeatureCard
            icon={<Zap className="w-8 h-8" />}
            title="Automated Strategies"
            description="Visual rule builder to create complex trading strategies without coding"
          />
          <FeatureCard
            icon={<BarChart3 className="w-8 h-8" />}
            title="Portfolio Analytics"
            description="Comprehensive performance tracking and risk-adjusted return analysis"
          />
          <FeatureCard
            icon={<Shield className="w-8 h-8" />}
            title="Risk Management"
            description="Advanced position sizing, stop-loss, and portfolio protection tools"
          />
          <FeatureCard
            icon={<TrendingUp className="w-8 h-8" />}
            title="Backtesting Engine"
            description="Test strategies against historical data with detailed performance metrics"
          />
        </div>
      </section>

      {/* CTA Section */}
      <section className="container py-20 border-t border-border">
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <h3 className="text-3xl font-bold text-foreground mb-4">Ready to Transform Your Trading?</h3>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of traders using OMNI-TRADE-Ω to make smarter, faster trading decisions.
          </p>
          <Button size="lg" asChild className="gap-2">
            <a href={getLoginUrl()}>
              Start Trading Now <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-8 mt-20">
        <div className="container text-center text-sm text-muted-foreground">
          <p>&copy; 2025 OMNI-TRADE-Ω. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6 hover:border-accent/50 transition-colors">
      <div className="text-accent mb-4">{icon}</div>
      <h4 className="font-semibold text-foreground mb-2">{title}</h4>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function QuickActionCard({ title, description, href }: { title: string; description: string; href: string }) {
  return (
    <a
      href={href}
      className="group rounded-lg border border-border bg-card p-6 hover:border-accent hover:bg-card/80 transition-all cursor-pointer"
    >
      <h4 className="font-semibold text-foreground mb-2 group-hover:text-accent transition-colors">{title}</h4>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      <div className="flex items-center gap-2 text-accent opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-sm font-medium">Explore</span>
        <ArrowRight className="w-4 h-4" />
      </div>
    </a>
  );
}

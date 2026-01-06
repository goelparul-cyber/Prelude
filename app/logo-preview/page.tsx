'use client';

import Logo1 from '@/components/Logo1';
import Logo3 from '@/components/Logo3';
import Logo6, { Logo6WithAccent, Logo6WithBackground } from '@/components/Logo6';

export default function LogoPreview() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-12">
      <div className="max-w-6xl mx-auto space-y-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">Prelude Logo Options</h1>
          <p className="text-slate-600">Three logo concepts to choose from</p>
        </div>

        {/* Logo 1: Musical Prelude */}
        <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-8">
          <h2 className="text-xl font-semibold text-slate-900 mb-6">Concept 1: Musical Prelude</h2>
          <div className="flex items-center gap-8 flex-wrap">
            <div className="flex flex-col items-center gap-3">
              <Logo1 className="w-12 h-12" color="text-blue-600" />
              <span className="text-sm text-slate-600">Small (48px)</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <Logo1 className="w-16 h-16" color="text-blue-600" />
              <span className="text-sm text-slate-600">Medium (64px)</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <Logo1 className="w-24 h-24" color="text-blue-600" />
              <span className="text-sm text-slate-600">Large (96px)</span>
            </div>
            <div className="flex flex-col items-center gap-3 bg-slate-900 p-6 rounded-2xl">
              <Logo1 className="w-16 h-16" color="text-white" />
              <span className="text-sm text-slate-400">On Dark</span>
            </div>
          </div>
          <p className="mt-6 text-slate-600 text-sm">
            Stylized musical note representing preparation and harmony. Clean, flowing lines that suggest movement and readiness.
          </p>
        </div>

        {/* Logo 3: Forward Arrow/Chevron */}
        <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-8">
          <h2 className="text-xl font-semibold text-slate-900 mb-6">Concept 3: Forward Arrow/Chevron with Circle</h2>
          <div className="flex items-center gap-8 flex-wrap">
            <div className="flex flex-col items-center gap-3">
              <Logo3 className="w-12 h-12" color="text-blue-600" />
              <span className="text-sm text-slate-600">Small (48px)</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <Logo3 className="w-16 h-16" color="text-blue-600" />
              <span className="text-sm text-slate-600">Medium (64px)</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <Logo3 className="w-24 h-24" color="text-blue-600" />
              <span className="text-sm text-slate-600">Large (96px)</span>
            </div>
            <div className="flex flex-col items-center gap-3 bg-slate-900 p-6 rounded-2xl">
              <Logo3 className="w-16 h-16" color="text-white" />
              <span className="text-sm text-slate-400">On Dark</span>
            </div>
          </div>
          <p className="mt-6 text-slate-600 text-sm">
            Forward-pointing chevron in a circle, representing progress, preparation, and moving forward. Modern and minimal.
          </p>
        </div>

        {/* Logo 6: Text-Based */}
        <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-8">
          <h2 className="text-xl font-semibold text-slate-900 mb-6">Concept 6: Text-Based with Typography Focus</h2>
          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-medium text-slate-700 mb-4">Option A: Simple Bold</h3>
              <div className="flex items-center gap-6 flex-wrap">
                <Logo6 className="text-2xl" />
                <Logo6 className="text-3xl" />
                <Logo6 className="text-4xl" />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-medium text-slate-700 mb-4">Option B: With Accent Line</h3>
              <div className="flex items-center gap-6 flex-wrap">
                <Logo6WithAccent className="text-2xl" />
                <Logo6WithAccent className="text-3xl" />
                <Logo6WithAccent className="text-4xl" />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-medium text-slate-700 mb-4">Option C: With Background</h3>
              <div className="flex items-center gap-6 flex-wrap">
                <Logo6WithBackground className="text-xl" />
                <Logo6WithBackground className="text-2xl" />
                <Logo6WithBackground className="text-3xl" />
              </div>
            </div>
          </div>
          <p className="mt-6 text-slate-600 text-sm">
            Clean typography-focused logo with optional accent elements. Professional and versatile, works well at any size.
          </p>
        </div>

        {/* Usage Examples */}
        <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-8">
          <h2 className="text-xl font-semibold text-slate-900 mb-6">In Context</h2>
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-slate-50 to-blue-50/30 p-6 rounded-2xl">
              <div className="flex items-center gap-4 mb-4">
                <Logo1 className="w-8 h-8" color="text-blue-600" />
                <Logo6 className="text-xl" />
                <span className="text-slate-600 ml-auto">Navigation Bar</span>
              </div>
            </div>
            <div className="bg-gradient-to-br from-slate-50 to-blue-50/30 p-6 rounded-2xl">
              <div className="flex flex-col items-center gap-4">
                <Logo3 className="w-16 h-16" color="text-blue-600" />
                <Logo6 className="text-3xl" />
                <span className="text-slate-600 text-sm">Landing Page Header</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


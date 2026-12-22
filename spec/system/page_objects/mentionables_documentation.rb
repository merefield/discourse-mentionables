# frozen_string_literal: true

require "base64"

module PageObjects
  module Pages
    class MentionablesDocumentation < PageObjects::Pages::Base
      def prepare_viewport
        page.current_window.resize_to(1280, 960)
      end

      def has_source_table?
        has_css?(".cooked table tbody tr", count: 3) &&
          has_css?(".cooked table", text: "Community handbook")
      end

      def capture(name)
        return unless ENV["MENTIONABLES_SCREENSHOTS"] == "1"

        directory = File.expand_path("../../../docs/images", __dir__)
        FileUtils.mkdir_p(directory)
        region =
          case name
          when "source-table"
            { x: 270, y: 60, width: 930, height: 390 }
          when "import-report"
            { x: 270, y: 120, width: 1000, height: 650 }
          when "onebox-preview"
            { x: 270, y: 60, width: 990, height: 460 }
          when "composer-autocomplete"
            { x: 0, y: 660, width: 1280, height: 300 }
          end
        page.driver.with_browser_page do |browser_page|
          scroll_x, scroll_y, scale = browser_page.evaluate(<<~JS)
            async () => {
              await document.fonts.ready;
              // The DOM can be ready before Chromium paints the table or hover card.
              await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => {})));
              for (const animation of document.getAnimations()) {
                if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) {
                  animation.finish();
                }
              }
              return [window.scrollX, window.scrollY, 1 / window.devicePixelRatio];
            }
          JS
          # Chromium clips in document coordinates, even for a scrolled viewport.
          clip = region.merge(x: region[:x] + scroll_x, y: region[:y] + scroll_y, scale: scale)
          screenshot =
            browser_page.command(
              "Page.captureScreenshot",
              { format: "png", clip: clip, captureBeyondViewport: true },
            )
          File.binwrite(
            File.join(directory, "#{name}.png"),
            Base64.strict_decode64(screenshot.fetch("data")),
          )
        end
      end
    end
  end
end

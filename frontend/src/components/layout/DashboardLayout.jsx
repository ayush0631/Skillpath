import Sidebar from './Sidebar'
import GoalSwitcher from './GoalSwitcher'

const DashboardLayout = ({ children }) => (
  <div className="dashboard-layout">
    <Sidebar />
    <main className="dashboard-main">
      <GoalSwitcher />
      {children}
    </main>
  </div>
)

export default DashboardLayout

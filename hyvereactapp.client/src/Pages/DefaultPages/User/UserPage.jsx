import HyvePage from '../../HyvePage';
import { UserConfig } from './UserConfig';

// Row actions (edit, enable/disable, delete, addresses, receivables) come from
// UserConfig.rowActions; HyvePage already passes `navigate` to every cell.
const UsersPage = () => <HyvePage config={UserConfig} />;

export default UsersPage;
